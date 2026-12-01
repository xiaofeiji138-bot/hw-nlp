import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from ortho import evaluate, plot
from ortho.data import evidence
from ortho.llm import Generation, Model
from ortho.rag import Assistant, Reply, message
from ortho.settings import CONTEXT_TOKENS, MAX_NEW_TOKENS


class UrgentReplyTests(unittest.TestCase):
    def setUp(self):
        index = Mock(documents={row["id"]: row for row in evidence()})
        index.candidates.return_value = []
        self.model = Mock()
        self.model.generate.return_value = Generation('{"ids":[]}', 12, 5, 0.1)
        self.assistant = Assistant(index=index, model=self.model, rerank=False)

    def test_urgent_synonyms_and_positive_clause_after_denial(self):
        for question in (
            "腰腿痛，突然尿不出来",
            "腰腿痛，突然不能排尿",
            "腰部一直很痛，我刚刚没办法排尿",
            "腰腿痛，没有尿失禁，但目前排尿困难",
        ):
            with self.subTest(question=question):
                reply = self.assistant.answer(question)
                self.assertEqual(reply.status, "urgent")
                self.assertEqual([cite["id"] for cite in reply.citations], ["DIS-2"])
        self.model.generate.assert_not_called()

    def test_negated_symptoms_do_not_trigger_urgent_reply(self):
        for question in ("腰腿痛，但没有排尿困难", "腰腿痛，未出现明显尿失禁", "我没有腰痛，但是排尿困难",
                         "腰腿痛，否认排尿困难、尿失禁或便失禁"):
            with self.subTest(question=question):
                self.assertNotEqual(self.assistant.answer(question).status, "urgent")

    def test_followup_uses_the_latest_user_turn(self):
        history = [message("user", "我腰腿痛"), message("assistant", "请描述其他症状。")]
        self.assertEqual(self.assistant.answer("现在突然不能排尿", history=history).status, "urgent")
        unrelated = [*history, message("user", "我想问腕管综合征"), message("assistant", "请说。")]
        self.assertNotEqual(self.assistant.answer("现在突然不能排尿", history=unrelated).status, "urgent")

    def test_reply_keeps_primary_and_cumulative_token_counts(self):
        self.model.generate.side_effect = [
            Generation('{"ids":[],"model_knowledge":"补充"}', 90, 10, 0.2),
            Generation('{"decision":"accept","model_knowledge":"补充"}', 45, 8, 0.3),
        ]
        reply = self.assistant.answer("骨科问题")
        self.assertEqual(reply.primary_prompt_tokens, 90)
        self.assertEqual(reply.prompt_tokens, 135)


class ContextBudgetTests(unittest.TestCase):
    def setUp(self):
        self.model = Model.__new__(Model)
        self.model.tokenize = lambda messages: "".join(item["content"] for item in messages)
        self.max_prompt = CONTEXT_TOKENS - MAX_NEW_TOKENS

    def test_exact_limit_and_one_token_over(self):
        for length in (self.max_prompt, self.max_prompt + 1):
            with self.subTest(length=length):
                prompt = [message("system", "S"), message("user", "X" * (length - 1))]
                if length == self.max_prompt:
                    self.assertEqual(len(self.model.fit_prompt(prompt, MAX_NEW_TOKENS)), self.max_prompt)
                else:
                    with self.assertRaisesRegex(ValueError, "40,960"):
                        self.model.fit_prompt(prompt, MAX_NEW_TOKENS)

    def test_fit_discards_only_the_oldest_complete_exchange(self):
        prompt = [message("system", "S"), message("user", "U"), message("assistant", "A"),
                  message("user", "u"), message("assistant", "a"), message("user", "X" * (self.max_prompt - 3))]
        fitted = self.model.fit_prompt(prompt, MAX_NEW_TOKENS)
        self.assertEqual(fitted, "Sua" + "X" * (self.max_prompt - 3))
        self.assertEqual(len(prompt), 6)

    def test_long_evaluation_uses_primary_count_and_checks_note_probe(self):
        model = Mock()
        model.tokenize.return_value = range(34500)
        model.generate.return_value = Generation("K7M4Q2", 34000, 6, 0.2)
        assistant = Mock(model=model)
        assistant.answer.return_value = Reply("answered", "答复", [{"id": "OST-1"}],
                                             prompt_tokens=35000, primary_prompt_tokens=20000)
        result = evaluate.long_context(assistant)
        self.assertFalse(result["rag_passed"])
        self.assertTrue(result["note_probe"]["passed"])
        self.assertFalse(result["passed"])


class EvaluationArchiveTests(unittest.TestCase):
    def test_partial_evaluation_writes_a_separate_file(self):
        with tempfile.TemporaryDirectory() as directory:
            runs = Path(directory)
            complete = runs / "results.json"
            complete.write_text("sentinel", encoding="utf-8")
            with (patch.object(evaluate, "EVALUATION_RUNS", runs),
                  patch.object(evaluate, "Assistant"),
                  patch.object(evaluate, "DATA", runs),
                  patch.object(evaluate, "long_context", return_value={"passed": True}),
                  patch("sys.argv", ["evaluate", "--section", "long"])):
                (runs / "stats.json").write_text("{}", encoding="utf-8")
                evaluate.main()
            self.assertEqual(complete.read_text(encoding="utf-8"), "sentinel")
            partial = runs / "results-long.json"
            self.assertTrue(json.loads(partial.read_text(encoding="utf-8"))["long_context"]["passed"])
            with self.assertRaisesRegex(ValueError, "完整评估结果"):
                plot.load_plot_data(partial, None)

    def test_audit_is_bound_to_the_exact_results_file(self):
        modes, audit = plot.load_plot_data(plot.ARCHIVED_RESULTS, plot.ARCHIVED_AUDIT)
        self.assertEqual(modes["baseline"]["edu"]["n"], 39)
        self.assertEqual(len(audit["baseline"]), 4)
        with tempfile.TemporaryDirectory() as directory:
            modified = Path(directory) / "results.json"
            modified.write_bytes(plot.ARCHIVED_RESULTS.read_bytes() + b"\n")
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                plot.load_plot_data(modified, plot.ARCHIVED_AUDIT)
            self.assertIsNone(plot.load_plot_data(modified, None)[1])
