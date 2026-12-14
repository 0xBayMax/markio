"""翻译、整理文章用的大模型客户端。

只对接 OpenAI 兼容的 /chat/completions 接口，DeepSeek、OpenAI、MiniMax、OpenRouter、
硅基流动以及本地的 Ollama / LM Studio 都走这一套，用户在「设置」里填地址、Key、模型名即可。
"""
import logging
import re

import httpx

from app.core.user_settings import UserSettings

logger = logging.getLogger(__name__)

# 推理模型（如 DeepSeek-R1、Qwen3 的思考模式）会把思考过程放在 <think> 标签里，产物里去掉
_THINK_RE = re.compile(r"<think>.*?</think>\s*", re.DOTALL)


def _split_chunks(text: str, chunk_size: int) -> list[str]:
    """按双换行符分块，避免切断句子和标签。"""
    chunks, current = [], ""
    for p in text.split("\n\n"):
        if len(current) + len(p) > chunk_size and current:
            chunks.append(current)
            current = p
        else:
            current += ("\n\n" + p) if current else p
    if current:
        chunks.append(current)
    return chunks


class LLMClient:
    async def generate_article(self, transcript: str, cfg: UserSettings) -> str:
        """生成结构化文章。超长文本分块整理后拼接。"""
        chunks = _split_chunks(transcript, 6000)  # 文章整理的块大一点
        if not chunks:
            return ""
        if len(chunks) == 1:
            return await self._generate_article_chunk(chunks[0], is_final=True, cfg=cfg)

        logger.info(f"Long text detected ({len(transcript)} chars). Splitting into {len(chunks)} chunks for article generation.")
        article_chunks = []
        for i, chunk in enumerate(chunks):
            logger.info(f"Generating article chunk {i+1}/{len(chunks)}...")
            article_chunks.append(await self._generate_article_chunk(chunk, is_final=False, cfg=cfg))
        return "\n\n---\n\n".join(article_chunks)

    async def _generate_article_chunk(self, transcript: str, is_final: bool, cfg: UserSettings) -> str:
        common_rules = (
            "1. 视角要求：请务必以【讲者本人（第一人称视角）】的口吻来撰写，就像讲者自己亲自在写博客或文章一样。绝对不要使用第三人称描述视角（如“讲者提到”），直接使用“我”来表述。\n"
            "2. 格式要求：使用 Markdown 格式和小标题进行段落划分，层次分明。全文禁止使用任何 emoji 表情符号。\n"
            "3. 降噪与重组：逐字稿中可能含有大量口语化废话、凑字数的短句、观众互动和停顿。请【大胆过滤无意义的闲聊和口语停顿】，提炼核心观点、数据和案例。**绝对禁止像原逐字稿一样用短句列表（如 `- xxx`）机械罗列，必须将内容重新组织为逻辑连贯、流畅的书面化段落。**\n"
            "4. 纯净输出：**绝对不要输出任何寒暄、引导语或任务回复性文本**（例如“好的，以下是根据您提供的逐字稿整理的文章”、“这是一份结构化文章”等），只允许输出文章正文内容。\n"
        )

        if is_final:
            prompt = (
                "请担任专业编辑，将以下逐字稿整理为结构化文章、添加小标题并提取核心摘要。\n"
                "【核心要求】：\n"
                f"{common_rules}\n"
                f"{transcript}"
            )
        else:
            prompt = (
                "请担任专业编辑，将以下这段【长视频的部分节选逐字稿】整理为结构化的书面正文。\n"
                "【要求】：\n"
                f"{common_rules}"
                "5. 拼接要求：因为这只是长视频的一部分，请**绝对不要在开头和结尾写任何形式的引言、总结、客套话或寒暄**，直接切入正文，方便我后续拼接。\n\n"
                f"{transcript}"
            )
        return await self.chat(prompt, cfg)

    async def translate_text(self, text: str, cfg: UserSettings) -> str:
        """将逐字稿翻译为中文。超长文本分块翻译。"""
        chunks = _split_chunks(text, 3000)  # 按字符数分块
        if not chunks:
            return ""
        if len(chunks) > 1:
            logger.info(f"Long text detected ({len(text)} chars). Splitting into {len(chunks)} chunks for translation.")
        translated = []
        for i, chunk in enumerate(chunks):
            logger.info(f"Translating chunk {i+1}/{len(chunks)}...")
            translated.append(await self._translate_chunk(chunk, cfg))
        return "\n\n".join(translated)

    async def _translate_chunk(self, text: str, cfg: UserSettings) -> str:
        prompt = (
            "请将以下逐字稿准确地翻译为中文。\n"
            "【重要规则】：\n"
            "1. 格式保持：如果原文是以 `- `（横杠加空格）开头的逐句格式，请在翻译后的每一句开头也必须保留 `- ` 符号，并且句子之间必须保留空行（双换行），维持一行一句话的排版。\n"
            "2. 标签保留：如果原文包含 [Speaker X] 这样的说话人标签，必须原样保留，绝不要将其翻译或删除。\n"
            "3. 纯净输出：每句原文只翻译一次，绝不要输出中英双语对照，也不要重复输出同一句话。只输出纯翻译结果，不要任何额外的解释、说明或开头语。\n\n"
            f"{text}"
        )
        return await self.chat(prompt, cfg)

    async def chat(self, prompt: str, cfg: UserSettings) -> str:
        url = cfg.llm_base_url.rstrip("/") + "/chat/completions"
        headers = {"Content-Type": "application/json"}
        if cfg.llm_api_key:
            headers["Authorization"] = f"Bearer {cfg.llm_api_key}"
        payload = {
            "model": cfg.llm_model,
            "messages": [{"role": "user", "content": prompt}],
            "max_tokens": 8000,
        }

        async def post(client: httpx.AsyncClient) -> httpx.Response:
            resp = await client.post(url, headers=headers, json=payload)
            # 部分新模型不接受 max_tokens 参数，去掉后重试一次
            if resp.status_code == 400 and "max_tokens" in resp.text:
                payload.pop("max_tokens")
                resp = await client.post(url, headers=headers, json=payload)
            return resp

        # 本地模型可能很慢，超时放宽到 10 分钟
        async with httpx.AsyncClient(timeout=600.0) as client:
            resp = await post(client)
            content, finish = self._parse(resp)
            # 推理模型（如 MiniMax-M4）可能把输出额度全用在思考上，正文为空；加大额度重试一次
            if not content and finish == "length" and "max_tokens" in payload:
                logger.info("LLM used up max_tokens while reasoning, retrying with a bigger budget")
                payload["max_tokens"] = 32000
                resp = await post(client)
                content, finish = self._parse(resp)
        if not content:
            if finish == "length":
                raise Exception("大模型的输出额度在思考阶段就用完了，没有生成正文。可以换一个非推理模型，或在服务商那里关闭思考模式后重试。")
            raise Exception("大模型返回了空内容，请检查模型名是否正确。")
        return content

    @staticmethod
    def _parse(resp: httpx.Response) -> tuple[str, str | None]:
        """返回（去掉思考过程后的正文, finish_reason）；接口报错时直接抛出。"""
        if resp.status_code == 429:
            raise Exception("大模型接口限流或额度用尽（429），请稍后重试或检查账户余额。")
        if resp.status_code >= 400:
            raise Exception(f"大模型接口返回 {resp.status_code}：{resp.text[:300]}")
        choice = (resp.json().get("choices") or [{}])[0]
        content = (choice.get("message") or {}).get("content") or ""
        return _THINK_RE.sub("", content).strip(), choice.get("finish_reason")


llm_client = LLMClient()
