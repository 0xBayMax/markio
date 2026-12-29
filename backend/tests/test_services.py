import json
from pathlib import Path

import httpx
import pytest

from app.core.user_settings import UserSettings
from app.services import media, video_downloader
from app.services.llm_client import llm_client
from app.services import whisper_client
from app.services.whisper_client import ApiWhisper, parse_api_result, spread_segments, split_sentences


async def test_split_audio_with_overlap(tmp_path):
    src = tmp_path / "long.mp3"
    code, err = await media._run(["-y", "-f", "lavfi", "-i", "anullsrc=r=16000:cl=mono", "-t", "1250",
                                  "-c:a", "libmp3lame", str(src)])
    assert code == 0, err
    duration = await media.get_duration(src)
    assert 1249 < duration < 1251
    chunks = await media.split_audio(src, tmp_path, duration)
    assert len(chunks) == 3
    assert 600 < await media.get_duration(chunks[0]) < 603  # 10 分钟 + 2 秒重叠


async def test_api_whisper_merges_chunks_and_drops_overlap(monkeypatch, tmp_path):
    asr = ApiWhisper()

    async def fake_duration(_):
        return 1250.0

    async def fake_split(src, out_dir, duration):
        return [tmp_path / "0.mp3", tmp_path / "1.mp3", tmp_path / "2.mp3"]

    async def fake_chunk(path, cfg, offset):
        # 每片都在核心区末尾 + 重叠区开头各有一句
        return {"text": "", "segments": [
            {"start": offset + 1, "end": offset + 2, "text": f"片{int(offset)}开头"},
            {"start": offset + 600.5, "end": offset + 601.5, "text": "重叠区"},
        ]}

    monkeypatch.setattr(media, "get_duration", fake_duration)
    monkeypatch.setattr(media, "split_audio", fake_split)
    monkeypatch.setattr(asr, "_transcribe_chunk", fake_chunk)

    result = await asr.transcribe(tmp_path / "a.mp3", UserSettings(asr_provider="api"), lambda f, m: None)
    texts = [s["text"] for s in result["segments"]]
    # 前两片的重叠区句子被丢弃，最后一片保留
    assert texts == ["片0开头", "片600开头", "片1200开头", "重叠区"]
    assert result["text"].startswith("- 片0开头\n\n- 片600开头")


def test_split_sentences():
    assert split_sentences("你好。世界！end") == "- 你好。\n\n- 世界！\n\n- end"


async def test_llm_chat_strips_think_and_retries_without_max_tokens(monkeypatch):
    calls = []

    def handler(request: httpx.Request):
        body = json.loads(request.content)
        calls.append(body)
        assert request.url.path == "/v1/chat/completions"
        if "max_tokens" in body:
            return httpx.Response(400, text="Unsupported parameter: max_tokens")
        return httpx.Response(200, json={"choices": [{"message": {"content": "<think>想一想</think>\n成功"}}]})

    real_client = httpx.AsyncClient
    monkeypatch.setattr(httpx, "AsyncClient", lambda **kw: real_client(transport=httpx.MockTransport(handler), **kw))

    cfg = UserSettings(llm_base_url="http://127.0.0.1:11434/v1/", llm_api_key="", llm_model="qwen")
    assert await llm_client.chat("hi", cfg) == "成功"
    assert len(calls) == 2 and "max_tokens" not in calls[1]


def _mock_llm(monkeypatch, handler):
    real_client = httpx.AsyncClient
    monkeypatch.setattr(httpx, "AsyncClient", lambda **kw: real_client(transport=httpx.MockTransport(handler), **kw))


# 推理模型（如 MiniMax-M4）可能把 max_tokens 全用在思考上，正文为空、finish_reason=length
_THINK_ONLY = {"choices": [{"finish_reason": "length", "message": {"content": "", "reasoning_content": "想了很久"}}]}


async def test_llm_chat_retries_with_bigger_budget_when_reasoning_eats_tokens(monkeypatch):
    budgets = []

    def handler(request: httpx.Request):
        budget = json.loads(request.content)["max_tokens"]
        budgets.append(budget)
        if budget <= 8000:
            return httpx.Response(200, json=_THINK_ONLY)
        return httpx.Response(200, json={"choices": [{"finish_reason": "stop", "message": {"content": "正文"}}]})

    _mock_llm(monkeypatch, handler)
    cfg = UserSettings(llm_base_url="https://api.example.com/v1", llm_api_key="k", llm_model="MiniMax-M4")
    assert await llm_client.chat("hi", cfg) == "正文"
    assert budgets[0] == 8000 and budgets[1] > 8000


async def test_llm_chat_explains_when_output_budget_still_used_up(monkeypatch):
    _mock_llm(monkeypatch, lambda request: httpx.Response(200, json=_THINK_ONLY))
    cfg = UserSettings(llm_base_url="https://api.example.com/v1", llm_api_key="k", llm_model="MiniMax-M4")
    with pytest.raises(Exception, match="思考"):
        await llm_client.chat("hi", cfg)


def test_vad_chunks_merge_up_to_limit(monkeypatch):
    import faster_whisper.vad as vad
    sr = whisper_client.SAMPLE_RATE
    speech = [(0, 10), (12, 25), (26, 40), (41, 45)]  # 秒
    monkeypatch.setattr(vad, "get_speech_timestamps",
                        lambda pcm, opts: [{"start": a * sr, "end": b * sr} for a, b in speech])
    assert whisper_client.vad_chunks(None, 28) == [(0, 25), (26, 45)]


def test_spread_segments_by_length():
    segs = spread_segments("你好。今天天气很好！", 10.0, 16.0)
    assert [s["text"] for s in segs] == ["你好。", "今天天气很好！"]
    assert segs[0]["start"] == 10.0 and abs(segs[0]["end"] - 11.8) < 1e-9  # 3 字 / 10 字 × 6 秒
    assert abs(segs[1]["end"] - 16.0) < 1e-9


def test_parse_api_result_variants():
    assert parse_api_result("glm", {"text": "甲"})["text"] == "甲"
    assert parse_api_result("glm", {"choices": [{"message": {"content": "乙"}}]})["text"] == "乙"
    qwen = {"choices": [{"message": {"content": [{"text": "丙"}, {"text": "丁"}]}}]}
    assert parse_api_result("qwen", qwen) == {"text": "丙丁", "segments": []}
    mm = parse_api_result("minimax", {"text": "戊", "segments": [{"start": 1, "end": 2.5, "text": " 戊 "}],
                                      "base_resp": {"status_code": 0}})
    assert mm["segments"] == [{"start": 1.0, "end": 2.5, "text": "戊"}]
    with pytest.raises(Exception, match="invalid api key"):
        parse_api_result("minimax", {"base_resp": {"status_code": 1004, "status_msg": "invalid api key"}})


@pytest.mark.parametrize("api_type", ["qwen", "minimax"])
async def test_vad_path_offsets_and_request_format(monkeypatch, tmp_path, api_type):
    import numpy as np
    seen = []

    def handler(request: httpx.Request):
        seen.append(request)
        if api_type == "qwen":
            body = json.loads(request.content)
            assert body["asr_options"]["language"] == "zh"
            assert body["messages"][0]["content"][0]["input_audio"]["data"].startswith("data:audio/wav;base64,")
            return httpx.Response(200, json={"choices": [{"message": {"content": "第一句。第二句。"}}]})
        assert request.headers["language"] == "zh"
        return httpx.Response(200, json={"text": "x", "segments": [{"start": 0.5, "end": 3, "text": "一句"}],
                                         "base_resp": {"status_code": 0, "status_msg": "success"}})

    real_client = httpx.AsyncClient
    monkeypatch.setattr(whisper_client.httpx, "AsyncClient",
                        lambda **kw: real_client(transport=httpx.MockTransport(handler), **kw))
    monkeypatch.setattr(whisper_client, "decode_pcm", lambda audio: np.zeros(16000 * 70, np.float32))
    monkeypatch.setattr(whisper_client, "vad_chunks", lambda pcm, limit: [(0.0, 20.0), (30.0, 50.0)])

    cfg = UserSettings(asr_provider="api", asr_api_type=api_type, asr_base_url="https://example.test/v1",
                       asr_api_key="k", asr_model="m", language="zh")
    result = await ApiWhisper().transcribe(tmp_path / "audio.mp3", cfg, lambda p, m: None)

    path = "/v1/chat/completions" if api_type == "qwen" else "/v1/speech_to_text"
    assert [r.url.path for r in seen] == [path, path]
    assert all(r.headers["authorization"] == "Bearer k" for r in seen)
    starts = [s["start"] for s in result["segments"]]
    if api_type == "minimax":
        assert starts == [0.5, 30.5]
    else:
        assert starts[0] == 0.0 and starts[2] == 30.0 and len(starts) == 4
    assert list(tmp_path.glob("vad_*.wav")) == []  # 临时切片已删除


def _mock_ydl(monkeypatch, errors):
    """依次抛出 errors 里的错误，用完后下载成功；返回每次创建 YoutubeDL 时的参数。"""
    created = []

    class FakeYDL:
        def __init__(self, opts):
            created.append(opts)

        def __enter__(self):
            return self

        def __exit__(self, *args):
            pass

        def extract_info(self, url, download):
            if errors:
                raise video_downloader.yt_dlp.utils.DownloadError(errors.pop(0))
            return {"id": "x"}

        def prepare_filename(self, info):
            return "source.webm"

    monkeypatch.setattr(video_downloader.yt_dlp, "YoutubeDL", FakeYDL)
    return created


async def test_download_retries_403_with_fresh_url_and_uses_bundled_deno(monkeypatch, tmp_path):
    created = _mock_ydl(monkeypatch, ["HTTP Error 403: Forbidden"] * 2)
    path = await video_downloader.video_downloader_client.download_audio("https://youtu.be/x", tmp_path)
    assert path.name == "source.webm"
    assert len(created) == 3
    assert Path(created[0]["js_runtimes"]["deno"]["path"]).is_file()


@pytest.mark.parametrize("error, attempts", [("HTTP Error 403: Forbidden", 3), ("Private video", 1)])
async def test_download_gives_up_with_reason(monkeypatch, tmp_path, error, attempts):
    created = _mock_ydl(monkeypatch, [error] * 5)
    with pytest.raises(Exception, match=f"视频链接下载失败：{error}"):
        await video_downloader.video_downloader_client.download_audio("https://youtu.be/x", tmp_path)
    assert len(created) == attempts
