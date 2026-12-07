# Cut-out model

The "Cut out shape" feature runs `u2netp.onnx` (U²-Net-P, Apache-2.0) in the browser.

Source: https://github.com/xuebinqin/U-2-Net (the `u2netp` weights, exported to ONNX, about 4.7 MB).

The file is not committed with the code. Place it at `static/models/u2netp.onnx`.
Until it is present, "Cut out shape" shows the "Couldn't load the cut-out tool" message
and the user can keep using corner crop.
