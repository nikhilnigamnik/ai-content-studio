"""Detect tempo and beat times in an audio file and print JSON to stdout."""

import argparse
import json
import sys

import librosa
import numpy as np


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("audio")
    args = parser.parse_args()

    samples, sample_rate = librosa.load(args.audio, sr=None, mono=True)
    tempo, beat_frames = librosa.beat.beat_track(y=samples, sr=sample_rate, units="frames")
    beat_times = librosa.frames_to_time(beat_frames, sr=sample_rate)

    json.dump(
        {
            "bpm": round(float(np.atleast_1d(tempo)[0]), 2),
            "beats": [round(float(t), 3) for t in beat_times],
        },
        sys.stdout,
    )


if __name__ == "__main__":
    main()
