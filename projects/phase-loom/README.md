# Phase Loom

Explore how a numerical integrator changes a harmonic oscillator's orbit and energy. 用同一个弹簧振子比较三种积分器，观察相图、能量漂移和步长减半后的误差。

## Try it

Open `index.html` in a browser to use the app. Run the numerical checks with Node.js 18+.

```sh
node --test orbit.test.cjs
```

Open index.html with orbit.js, ui.js and style.css in the same folder. Select Euler and use 32 steps per period for 3 periods, then switch to Velocity Verlet. The first orbit expands and the second stays near the exact circle. Export the CSV to reproduce the plots in your own notebook.

## Working with your own data

The unit oscillator has mass and stiffness equal to one. Start at x=1, v=0. The analytical solution is x=cos(t), v=−sin(t). The app compares explicit Euler, kick–drift symplectic Euler and velocity Verlet at equal elapsed time. Final error is Euclidean distance in (x,v); the energy chart reports signed (E/E₀−1). The phase axes have equal scales and rescale together. The half-step diagnostic repeats the simulation at twice the resolution. Runs entirely in the browser, offline, without third-party scripts.

Browser requirements: a current browser with SVG, range controls and file download support. Node.js 18+ is used only for tests.

## Contributing

Open an issue with a minimal input, the result you expected and the output you saw. Synthetic or openly licensed example data are welcome.

## License

[MIT](./LICENSE).
