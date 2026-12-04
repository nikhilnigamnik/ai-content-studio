"""Transcribe an audio file with word timestamps and print JSON to stdout."""

import argparse
import json
import sys

import mlx_whisper


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("audio")
    parser.add_argument("--model", required=True)
    args = parser.parse_args()

    result = mlx_whisper.transcribe(
        args.audio,
        path_or_hf_repo=args.model,
        word_timestamps=True,
        verbose=None,
    )

    segments = []
    for segment in result.get("segments", []):
        words = [
            {"word": w["word"], "start": round(float(w["start"]), 3), "end": round(float(w["end"]), 3)}
            for w in segment.get("words", [])
        ]
        segments.append(
            {
                "start": round(float(segment["start"]), 3),
                "end": round(float(segment["end"]), 3),
                "text": segment["text"],
                "words": words,
            }
        )

    json.dump({"language": result.get("language"), "segments": segments}, sys.stdout)


if __name__ == "__main__":
    main()
