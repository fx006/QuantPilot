from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import IsolatedAsyncioTestCase
from unittest.mock import patch

from fastapi import HTTPException

from apps.api import settings


class ModelSettings(IsolatedAsyncioTestCase):
    async def test_saved_routes_and_secret_are_isolated_from_drafts(self):
        with (
            TemporaryDirectory() as folder,
            patch.multiple(
                settings,
                CONFIG=Path(folder) / "settings.json",
                state=settings.Config(),
                tested=None,
            ),
            patch.object(
                settings, "cloud", return_value=('{"ok":true}', "deepseek-flash")
            ) as cloud,
        ):
            ai = settings.public()["ai"]
            ai.update(
                source="cloud",
                customTasks=True,
                routes={
                    "interpret": "local",
                    "explain": "deep:deepseek-flash",
                    "stock": "default",
                },
            )
            draft = {"ai": ai, "key": "private-test-credential"}
            await settings.test_ai(draft)
            self.assertEqual(settings.state.ai.source, "local")
            reply = await settings.save_ai(draft)
            self.assertEqual(cloud.await_count, 2)
            self.assertNotIn(draft["key"], str(reply))
            saved = settings.Config.model_validate_json(settings.CONFIG.read_text())
            self.assertIsNone(settings.resolve(saved.ai, "interpret"))
            self.assertEqual(
                settings.resolve(saved.ai, "explain"), ("deep", "deepseek-flash")
            )
            self.assertEqual(
                settings.resolve(saved.ai, "stock"), ("deep", "deepseek-v4-pro")
            )
            ai["profiles"]["deep"]["url"] = "https://example.invalid/v1"
            self.assertNotIn("deep", settings.candidate({"ai": ai}).keys)
            cloud.side_effect = HTTPException(502, "鉴权失败")
            with self.assertRaises(HTTPException):
                await settings.save_ai({"ai": ai, "key": "other"})
            self.assertEqual(settings.state, saved)
