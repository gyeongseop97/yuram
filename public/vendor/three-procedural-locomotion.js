/*!
 * Portions of three-procedural-locomotion v0.11.1
 * https://github.com/PabloMesquida/three-procedural-locomotion/tree/3441e5992828c29202f50d1a1250cf4830b1df32
 * src/locomotion/FootTarget.ts and src/core/spring.ts, transpiled to JS.
 * Yuram adaptation below uses scalar sole samples and the existing IK chain.
 *
 * MIT License
 *
 * Copyright (c) 2026 Pablo Mesquida
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

const LIFT_DELAY = 0.12;
const ARC_PEAK = 0.25;
const RUN_ARC_PEAK = 0.38;
const TOE_UP_DELAY = 0.15;
export function swingBlend(swing, t, walk, pace) {
    const goingUp = swing.end.y > swing.start.y;
    const delayed = smoothstep((t - LIFT_DELAY) / (1 - 2 * LIFT_DELAY));
    const delay = LIFT_DELAY * (1 - pace);
    const running = smoothstep((t - delay) / (1 - 2 * delay));
    return {
        s: goingUp ? delayed : mix(running, smoothstep(t), walk),
        k: goingUp ? smoothstep(t / 0.6) : mix(smoothstep((t - 0.4) / 0.6), swing.dropDelay > 0 ? smoothstep((t - swing.dropDelay) / (1 - swing.dropDelay)) : smoothstep(t), walk),
        turn: mix(smoothstep(t / 0.5), smoothstep((t - TOE_UP_DELAY) / (1 - TOE_UP_DELAY)), walk)
    };
}
export function swingArc(t, walk = 1) {
    const peak = RUN_ARC_PEAK + (ARC_PEAK - RUN_ARC_PEAK) * walk;
    if (t >= peak) return 1 - smoothstep((t - peak) / (1 - peak));
    return mix(Math.sin(Math.PI / 2 * (t / peak)), smoothstep(t / peak), walk);
}
function mix(a, b, k) {
    return a + (b - a) * k;
}
function smoothstep(x) {
    const t = Math.min(Math.max(x, 0), 1);
    return t * t * (3 - 2 * t);
}

export function createSpring() {
    return {
        target: 0,
        value: 0,
        velocity: 0
    };
}
export function snapSpring(spring) {
    spring.value = spring.target;
    spring.velocity = 0;
}
export function stepSpring(spring, w, zeta, dt) {
    if (!(dt > 0)) return;
    const steps = Math.max(Math.ceil(dt * 120 - 1e-9), Math.ceil(dt * w / 0.5));
    const h = dt / steps;
    for(let i = 0; i < steps; i++){
        spring.velocity += (w * w * (spring.target - spring.value) - 2 * zeta * w * spring.velocity) * h;
        spring.value += spring.velocity * h;
    }
}

// FootPlacement.belowSole, expressed in the shoe frame. The supporting
// plane is pitched around X and banked around Z, in radians.
export function belowSole(heel, pitch, bank, x, z, height) {
    const soleY = heel - z * Math.tan(pitch) + x * Math.tan(bank) / Math.cos(pitch);
    return Math.max(0, height - soleY);
}
