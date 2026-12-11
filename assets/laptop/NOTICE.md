# Laptop hero: credits

The 3D laptop model (`mac.glb`) and the hinge animation it is based on come
from "Floating Laptop" by Paul Henschel, in pmndrs/examples:
https://github.com/pmndrs/examples/tree/main/examples/floating-laptop

The model was converted from Draco to plain glTF, and its original screen
texture was removed. `esd-laptop.js` is a port of the example from React Three
Fiber to plain three.js (bundled with three.js, MIT, © three.js authors).

MIT License — Copyright (c) 2024 Poimandres

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Rebuilding

`laptop.src.js` is the readable source of `esd-laptop.js`. To rebuild it:

    npm i three@0.170.0 esbuild
    npx esbuild assets/laptop/laptop.src.js --bundle --minify --format=iife \
      --target=es2019 --legal-comments=eof --outfile=assets/laptop/esd-laptop.js
