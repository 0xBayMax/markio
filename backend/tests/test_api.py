from pathlib import Path

import pytest

from app.core import user_settings
from app.core.config import settings
from app.core.user_settings import UserSettingsUpdate
from app.models.task import Task
from app.services import whisper_client
from app.services.llm_client import llm_client
from app.db.session import AsyncSessionLocal
from app.tasks.db_queue import OUTPUT_FILES, task_output_dir, task_queue


@pytest.fixture(autouse=True)
def reset_settings():
    settings.SETTINGS_FILE.unlink(missing_ok=True)
    yield
    settings.API_TOKEN = ""


async def test_settings_mask_and_keep_key(client):
    r = await client.get("/api/v1/settings")
    assert r.status_code == 200
    assert r.json()["asr_provider"] == "local"

    r = await client.put("/api/v1/settings", json={"llm_api_key": "sk-abcdefghijkl1234", "llm_model": "m1"})
    assert r.json()["llm_api_key"] == "••••1234"

    # 不回传 Key 时保留原值
    await client.put("/api/v1/settings", json={"llm_model": "m2"})
    saved = user_settings.load()
    assert saved.llm_api_key == "sk-abcdefghijkl1234"
    assert saved.llm_model == "m2"


async def test_token_and_host_guard(client):
    settings.API_TOKEN = "secret-token"
    assert (await client.get("/api/v1/settings")).status_code == 401
    assert (await client.get("/api/v1/settings", headers={"X-Markio-Token": "wrong"})).status_code == 401
    assert (await client.get("/api/v1/settings", headers={"X-Markio-Token": "secret-token"})).status_code == 200
    # DNS 重绑定：Host 不是本机一律拒绝
    r = await client.get("/api/v1/settings", headers={"X-Markio-Token": "secret-token", "Host": "evil.example.com"})
    assert r.status_code == 403


async def test_create_task_requires_llm_for_article(client):
    user_settings.save(UserSettingsUpdate(llm_base_url="", llm_model=""))
    r = await client.post("/api/v1/tasks/upload", files={"file": ("a.mp3", b"fake", "audio/mpeg")})
    file_id = r.json()["file_id"]
    r = await client.post("/api/v1/tasks/", json={
        "source_type": "upload", "source_url": file_id,
        "options": {"generate_transcript": True, "article_generation": True},
    })
    assert r.status_code == 400
    assert "大模型" in r.json()["detail"]


async def test_upload_rejects_path_traversal(client):
    r = await client.post("/api/v1/tasks/", json={
        "source_type": "upload", "source_url": "../settings.json",
        "options": {"generate_transcript": True, "article_generation": False},
    })
    assert r.status_code == 400


async def test_full_pipeline_with_mocked_models(client, monkeypatch, tmp_path):
    """真实走 FFmpeg 抽音轨，转写和大模型用假实现，验证产物文件、下载和删除。"""
    from app.services import media

    # 生成 3 秒的测试音频
    src = tmp_path / "tone.wav"
    code, _ = await media._run(["-y", "-f", "lavfi", "-i", "sine=frequency=440:duration=3", str(src)])
    assert code == 0

    async def fake_transcribe(audio, cfg, progress):
        assert audio.exists()
        progress(1.0, "done")
        return {"text": "- 你好世界。", "segments": [{"start": 0.0, "end": 1.5, "text": "你好世界。"}]}

    async def fake_chat(prompt, cfg):
        return "# 文章\n\n正文" if "编辑" in prompt else "- 你好世界。"

    monkeypatch.setattr(whisper_client, "transcribe", fake_transcribe)
    monkeypatch.setattr(llm_client, "chat", fake_chat)

    with open(src, "rb") as f:
        file_id = (await client.post("/api/v1/tasks/upload", files={"file": ("tone.wav", f, "audio/wav")})).json()["file_id"]
    r = await client.post("/api/v1/tasks/", json={
        "source_type": "upload", "source_url": file_id, "project_name": "测试/项目",
        "options": {"generate_srt": True, "generate_transcript": True, "translation": True, "article_generation": True},
    })
    assert r.status_code == 200, r.text
    task_id = r.json()["id"]

    task = await task_queue.fetch_and_lock_task()
    assert task.id == task_id
    await task_queue.process_task(task)

    r = await client.get(f"/api/v1/tasks/{task_id}")
    body = r.json()
    assert body["status"] == "completed", body
    assert 2.5 < body["duration_seconds"] < 3.5

    out = task_output_dir(task_id)
    assert {p.name for p in out.iterdir()} == set(OUTPUT_FILES.values())
    assert "00:00:00,000 --> 00:00:01,500" in (out / OUTPUT_FILES["srt"]).read_text(encoding="utf-8")
    assert not (settings.UPLOAD_DIR / file_id).exists()  # 上传副本已清理

    r = await client.get(f"/api/v1/tasks/{task_id}/download/article")
    assert r.status_code == 200
    assert "filename*=UTF-8''" in r.headers["content-disposition"]
    assert r.text.startswith("# 文章")

    assert (await client.delete(f"/api/v1/tasks/{task_id}")).status_code == 200
    assert not out.exists()


async def test_interrupted_tasks_marked_failed(client):
    async with AsyncSessionLocal() as s:
        s.add(Task(source_type="link", source_url="x", status="transcribing", options={}))
        await s.commit()
    await task_queue.recover_interrupted()
    tasks = (await client.get("/api/v1/tasks/")).json()
    assert tasks[0]["status"] == "failed"
    assert "中断" in tasks[0]["error_message"]
