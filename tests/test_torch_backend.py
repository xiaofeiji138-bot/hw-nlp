"""Windows smoke tests with tiny random Qwen models and no remote model downloads."""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from ortho.settings import BACKEND


def tiny_models(root):
    """Create offline fixtures for both the Windows launcher and unit tests."""
    import torch
    from tokenizers import Tokenizer, models, pre_tokenizers
    from transformers import (PreTrainedTokenizerFast, Qwen3Config, Qwen3Model, Qwen3ForCausalLM,
                              Qwen3_5TextConfig, Qwen3_5ForCausalLM)
    torch.manual_seed(7)
    vocab = dict(zip(["[UNK]", "[PAD]", "yes", "no", "hello", "world"], range(6)))
    raw = Tokenizer(models.WordLevel(vocab, unk_token="[UNK]"))
    raw.pre_tokenizer = pre_tokenizers.Whitespace()
    tokenizer = PreTrainedTokenizerFast(tokenizer_object=raw, pad_token="[PAD]", unk_token="[UNK]")
    tokenizer.chat_template = "{{ messages[0]['content'] }}"
    common = dict(vocab_size=16, intermediate_size=64, num_attention_heads=2,
                  num_key_value_heads=1, head_dim=32, pad_token_id=1, eos_token_id=15)
    config = Qwen3Config(hidden_size=1024, num_hidden_layers=1, **common)
    text = Qwen3_5TextConfig(hidden_size=64, num_hidden_layers=2, linear_key_head_dim=16,
                             linear_value_head_dim=16, linear_num_key_heads=2, linear_num_value_heads=2,
                             layer_types=["linear_attention", "full_attention"],
                             rope_parameters={"rope_type": "default", "rope_theta": 10000.0,
                                              "mrope_section": [4, 2, 2]}, **common)
    for name, model in [("embed", Qwen3Model(config)), ("rank", Qwen3ForCausalLM(config)),
                        ("chat", Qwen3_5ForCausalLM(text))]:
        model.save_pretrained(root / name)
        tokenizer.save_pretrained(root / name)


@unittest.skipUnless(BACKEND == "torch", "PyTorch only")
class TorchSmokeTest(unittest.TestCase):
    def test_local_models(self):
        import numpy as np
        from ortho.data import evidence
        from ortho.llm import Model
        from ortho.reranker import Reranker
        from ortho.retrieval import Index, build

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "骨科 测试"
            tiny_models(root)
            with patch("ortho.embedding.snapshot", return_value=root / "embed"):
                path = root / "测试.sqlite"
                build(list(evidence())[:5], path)
                index = Index(path)
                vectors = index.encoder.batch(["hello", "hello world"])
                self.assertEqual(vectors.shape, (2, 1024))
                np.testing.assert_allclose(np.linalg.norm(vectors, axis=1), 1, atol=1e-5)
                np.testing.assert_allclose(vectors[0], index.encoder.batch(["hello"])[0], atol=1e-3)
                self.assertEqual(len(index.candidates("踝关节", "evidence", limit=2)), 2)
            with patch("ortho.reranker.snapshot", return_value=root / "rank"):
                scores = Reranker().scores("hello", ["world", "hello world"])
                self.assertEqual(len(scores), 2)
                self.assertTrue(np.isfinite(scores).all())
            with patch("ortho.llm.model_path", return_value=root / "chat"):
                result = Model().generate([{"role": "user", "content": "hello world"}], limit=2)
                self.assertEqual(result.prompt_tokens, 2)
                self.assertIn(result.generated_tokens, [1, 2])
