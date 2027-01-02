# CNN lab: how the page networks were trained

Plain numpy, no deep-learning framework. Run from the `cnn-lab` folder.

1. Make the data with the same generator the pages use:
   `node train/dump.js A 24000 100000 trA.bin` (task A, 8 shapes; also `B` for the 4 target shapes,
   and a 5th argument `class` to add the class watermark used on the What CNNs Learn page).
2. Train: `python3 train/cnn.py trA.bin teA.bin netA.json 8` (about 2.5 minutes on 2 CPU cores, 99.5% test accuracy).
3. `tagtrain.py` trains the watermark network; `transfer.py` runs the transfer-learning experiments.
4. The JSON weights are wrapped as `window.WEIGHTS_A = {...};` in `weights-a.js` for the browser.

The scripts read and write under `/tmp`; edit the paths to run elsewhere.
