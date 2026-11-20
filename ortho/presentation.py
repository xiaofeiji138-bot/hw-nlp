"""Group verified evidence sentences for the reader without changing their wording."""

import re

# Ordered by sentence in each curated passage. Unclassified or changed passages
# remain a single evidence block so an edited passage cannot inherit stale labels.
SECTIONS = {
    "ANK-1": ("cause", "symptoms"), "ANK-2": ("symptoms", "care", "care"), "ANK-3": ("rehab", "rehab"),
    "KOA-1": ("cause", "symptoms"), "KOA-2": ("rehab", "rehab"), "KOA-3": ("care", "care"),
    "OST-1": ("care", "care"), "OST-2": ("rehab", "rehab"),
    "OST-3": ("evidence", "care", "care", "care"),
    "TEN-1": ("evidence", "symptoms", "cause"),
    "MEN-1": ("evidence", "symptoms"), "MEN-2": ("care", "care"),
    "RAD-1": ("evidence", "cause"), "RAD-2": ("care", "care"),
    "DIS-1": ("symptoms", "care"), "CTS-1": ("cause", "symptoms"), "CTS-2": ("care",),
    "FAS-1": ("symptoms",), "FAS-2": ("care", "care"),
    "ROT-1": ("evidence", "symptoms"), "ROT-2": ("care", "care"),
    "ACL-1": ("evidence", "cause"), "ACL-2": ("care", "care"),
    "CLA-1": ("cause", "symptoms"), "CLA-2": ("care", "care"),
    "STR-1": ("cause", "cause"), "STR-2": ("care", "care"),
}


def answer_blocks(reply):
    parts = [item["text"] for item in reply.citations]
    if reply.model_knowledge:
        parts.append(reply.model_knowledge)
    if reply.status != "answered" or "\n\n".join(parts) != reply.answer:
        section = "care" if reply.status == "urgent" else "evidence"
        citation = 1 if len(reply.citations) == 1 else None
        return [{"section": section, "citation": citation, "text": reply.answer}]

    blocks = []
    for number, source in enumerate(reply.citations, 1):
        passage = source["text"]
        sentences = [part for part in re.split(r"(?<=[。！？])", passage) if part]
        sections = SECTIONS.get(source["id"])
        if sections is None or len(sections) != len(sentences):
            sentences, sections = [passage], ("evidence",)

        for position, (section, sentence) in enumerate(zip(sections, sentences)):
            # Preserve byte-for-byte text for consumers that concatenate only the deltas.
            if position == 0 and number > 1:
                sentence = "\n\n" + sentence
            blocks.append({"section": section, "citation": number, "text": sentence})
    if reply.model_knowledge:
        prefix = "\n\n" if blocks else ""
        blocks.append({"section": "knowledge", "citation": None, "text": prefix + reply.model_knowledge})
    return blocks
