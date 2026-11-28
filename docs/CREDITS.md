# Credits and licenses

Everything that ships with Dead Draw and is not Slahie Studios' own work, with the license that lets it be sold.
Add a line here before anything new ships. Nothing goes in the game without a license that allows commercial use.

## Data

| What | Used for | License | What it asks of us |
| --- | --- | --- | --- |
| **Quick, Draw! Dataset**, Google ([github.com/googlecreativelab/quickdraw-dataset](https://github.com/googlecreativelab/quickdraw-dataset)) | Training the sketch-recognition model (`src/models/`). The drawings The Artist makes on its turn (`src/data/artist-drawings.json`) are individual drawings from it, selected and otherwise unchanged. | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Credit Google and the dataset, link the license, and say what was changed. Commercial use is allowed. **To do before release: an in-game credits screen carrying this line.** |

The trained model itself (`sketch-v1.bin`) is our own work, produced by `tools/recognition/`.

## Software that ships inside the game

| What | License |
| --- | --- |
| Electron (and Chromium, Node.js inside it) | MIT, plus the notices in `LICENSES.chromium.html`, which the build ships beside the game |

## Software used only to build (does not ship)

| What | License |
| --- | --- |
| electron-builder | MIT |
| PyTorch (model training) | BSD-3-Clause |
| NumPy (model training) | BSD-3-Clause |

## Not yet checked (from the owner's brief, §31)

- Whether the name "Dead Draw" / "DEADRAW" is free to use as a game title and on Steam.
- Steam's AI-generated content disclosure. The game's code, text and placeholder art so far were written with an AI
  assistant, and the recognition model is a machine-learning model that runs live in the game. Steam's content
  survey asks about both kinds; it needs answering when the store page is made.
