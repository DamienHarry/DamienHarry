# Phase Loom

Explore how a numerical integrator changes a harmonic oscillator's orbit and energy. 用同一个弹簧振子比较三种积分器，观察相图、能量漂移和步长减半后的误差。

## Try it

Open `index.html` in a browser to use the app. Run the numerical checks with Node.js 18+.

```sh
node --test orbit.test.cjs
```

Open index.html with orbit.js, ui.js and style.css in the same folder. Select Euler and use 32 steps per period for 3 periods, then switch to Velocity Verlet. The first orbit expands and the second stays near the exact circle. Export the CSV to reproduce the plots in your own notebook.

## When one endpoint hides an error

Choose **Try the 32-step lesson**. The app runs three periods at 32 and 64 steps per period for each method. **First quarter** picks sample 8 of 96 in the coarser run. Compare that row with **End**.

| Integrator | Error ratio at a quarter period → three periods | Peak ratio |
| --- | ---: | ---: |
| Explicit Euler | 2.061 → 3.420 | 3.420 |
| Symplectic Euler | 2.034 → 4.047 | 2.256 |
| Velocity Verlet | 4.010 → 3.998 | 4.004 |

The last column compares the peak errors over all sampled times.

A ratio is the state error on the coarse grid divided by the error after halving the step. The time slider pairs coarse sample `i` with fine sample `2i`. If the fine error is zero the ratio is undefined and the CSV field is empty. Peak ratios use each grid's own maximum. A non-multiple of four puts the first-quarter control at the nearest sampled time.

Symplectic Euler is first order in general. At a whole number of periods, one leading error term can cancel, making the final ratio look close to four. Compare several resolutions and the quarter-period samples before drawing a conclusion.

**Play** follows actual computed states with an orange marker and an exact reference ring. Move the slider with arrow keys to study individual steps. **Export trajectory CSV** keeps the original four columns for [FieldAtlas](https://github.com/DamienHarry/fieldatlas/tree/main/examples/oscillator). **Export comparison CSV** writes the error pair at every coarse sample for all three methods.

**复现实验**　选择 32 步示例，在四分之一周期和整周期末之间切换。辛欧拉法的误差比分别约为 2.034 和 4.047。单独看终点可能误判收敛阶。拖动时间轴可并排检查三种算法，空白比值表示分母为零。

## Working with your own data

The unit oscillator has mass and stiffness equal to one. Start at x=1, v=0. The analytical solution is x=cos(t), v=−sin(t). The app compares explicit Euler, kick–drift symplectic Euler and velocity Verlet at equal elapsed time. Final error is Euclidean distance in (x,v). The energy chart reports signed (E/E₀−1). The phase axes have equal scales and rescale together. The half-step diagnostic repeats the simulation at twice the resolution. Runs entirely in the browser, offline, without third-party scripts.

Use a current browser with SVG, range controls and file download support. Node.js 18+ is used only for tests.

## Contributing

Open an issue with a minimal input, the result you expected and the output you saw. Synthetic or openly licensed example data are welcome.

## License

[MIT](./LICENSE).
