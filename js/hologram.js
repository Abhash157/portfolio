import { buildShapes, sampleText } from './shapes.js';
import { NEPAL } from './places.js';

const VERTEX = `
attribute vec4 a0, a1, a2, a3, a4, aSeed, aMeta, aText;
uniform float uTime, uStage, uAssemble, uAspect, uScale, uSize, uDim, uRing, uNode, uPulse, uText, uInk;
uniform vec2 uOffset, uRot, uMouse, uPulseAt;
uniform vec3 uGlobe; // turn, tilt and how far it sways
uniform vec3 uCool, uHot;
varying vec4 vColor;

vec3 rx(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
vec3 ry(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }
vec3 rz(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }

// Position, brightness and warmth of this particle in shape n, including its idle motion
void shape(float n, float t, out vec3 p, out float i, out float hot) {
    hot = 0.0;
    if (n < 0.5) {
        float g = aMeta.x;
        p = a0.xyz; i = a0.w;
        if (g < 0.5) { p = ry(p, t * 0.5); hot = 1.0; i *= 0.85 + 0.25 * sin(t * 1.7); }
        else if (g < 1.5) p = ry(rx(ry(p, t * 0.7), 1.15), t * 0.22);
        else if (g < 2.5) p = rz(rx(ry(p, -t * 0.5), -0.55), 0.65 + t * 0.12);
        else if (g < 3.5) p = rx(rz(ry(p, t * 0.4), 1.25), t * 0.17);
        else p = ry(p, t * 0.06);
    } else if (n < 1.5) {
        p = rz(ry(a1.xyz, t * 0.35), 0.2); i = a1.w;
        if (aMeta.z > -0.5) {
            hot = 1.0;
            i *= 0.85 + 0.25 * sin(t * 2.0 - aMeta.z * 1.6);
            if (abs(aMeta.z - uNode) < 0.5) i *= 2.6;
            else if (uNode > -0.5) i *= 0.35;
        }
    } else if (n < 2.5) {
        p = rx(a2.xyz, -0.5); i = a2.w;
        float sweep = fract(t * 0.14 - atan(a2.x, a2.y) / 6.2831853);
        i *= 1.0 + pow(1.0 - sweep, 10.0) * 1.3;
        if (aMeta.y < -0.5 && length(a2.xy) < 0.2) hot = 1.0;
        if (uRing > -0.5) {
            if (abs(aMeta.y - uRing) < 0.5) { hot = 1.0; i = i * 1.7 + 0.08; }
            else i *= 0.3;
        }
    } else if (n < 3.5) {
        p = ry(a3.xyz, sin(t * 0.45) * 0.55); i = a3.w;
        float scan = exp(-pow((p.y - (fract(t * 0.2) * 3.0 - 1.5)) * 9.0, 2.0));
        i *= 1.0 + scan * 1.5;
        hot = scan;
    } else {
        // Sway instead of spinning, so both ends of the signal stay in view
        p = rx(ry(a4.xyz, uGlobe.x + sin(t * 0.22) * uGlobe.z), uGlobe.y); i = a4.w;
        i *= 0.18 + 0.82 * smoothstep(-0.45, 0.35, p.z); // the far side stays faint
        if (aMeta.w > -0.5) { hot = 1.0; i *= 0.25 + 2.4 * pow(fract(aMeta.w - t * 0.3), 8.0); }
    }
}

void main() {
    float t = uTime;

    if (aMeta.x > 7.5 && aMeta.x < 8.5) {
        vec2 star = a0.xy + uRot * a0.z * 0.1;
        star.y = mod(star.y + uStage * a0.z * 0.14 + 1.15, 2.3) - 1.15;
        float twinkle = 0.6 + 0.4 * sin(t * (0.4 + aSeed.x) + aSeed.y * 6.28);
        gl_Position = vec4(star, 0.0, 1.0);
        gl_PointSize = uSize * (0.35 + aSeed.z * 0.55);
        vColor = vec4(uCool, a0.w * twinkle * uAssemble);
        return;
    }

    vec3 p;
    float i;
    float hot = 0.0;
    bool table = aMeta.x > 8.5;

    if (table) {
        p = a0.xyz; i = a0.w;
        if (aMeta.w > 0.5) {
            float rise = fract(aSeed.w + t * 0.08 * (0.5 + aSeed.y));
            p.y += rise * 1.4;
            i *= (1.0 - rise) * 0.8;
            p = ry(p, t * 0.3);
        } else {
            float radius = length(p.xz);
            p = ry(p, t * (radius > 0.55 && radius < 0.85 ? -0.16 : 0.12));
        }
        i *= 1.0 - 0.75 * uText;
    } else {
        float stage = clamp(uStage, 0.0, 4.0);
        float from = floor(min(stage, 3.999));
        float f = smoothstep(0.0, 1.0, clamp((stage - from) * 1.5 - aSeed.x * 0.5, 0.0, 1.0));
        vec3 pa, pb;
        float ia, ib, ha, hb;
        shape(from, t, pa, ia, ha);
        shape(from + 1.0, t, pb, ib, hb);
        p = mix(pa, pb, f);
        i = mix(ia, ib, f);
        hot = mix(ha, hb, f);

        float burst = sin(f * 3.14159265);
        p += (aSeed.yzw - 0.5) * burst * 1.2;
        p = ry(p, burst * (aSeed.y - 0.35) * 1.6);
        p = rx(ry(p, uRot.x), uRot.y);

        // Words typed into the terminal take over from the shape
        if (uText > 0.001) {
            float w = smoothstep(0.0, 1.0, clamp(uText * 1.5 - aSeed.x * 0.5, 0.0, 1.0));
            vec3 q = aText.xyz + vec3(sin(t * 1.3 + aSeed.y * 20.0), cos(t * 1.1 + aSeed.z * 20.0), 0.0) * 0.004;
            float sweep = exp(-pow((q.x - (fract(t * 0.22) * 3.4 - 1.7)) * 7.0, 2.0));
            p = mix(p, rx(ry(q, uRot.x * 0.35), uRot.y * 0.35), w);
            p += (aSeed.zwy - 0.5) * sin(w * 3.14159265) * 0.7;
            i = mix(i, uInk * aText.w * (1.0 + sweep), w);
            hot = mix(hot, max(sweep, step(aSeed.w, 0.05)), w);
        }
    }

    // Opening sequence: particles fly in from deep space
    float a = clamp(uAssemble * 1.6 - aSeed.w * 0.6, 0.0, 1.0);
    a = 1.0 - pow(1.0 - a, 3.0);
    p = mix((aSeed.xyz - 0.5) * vec3(9.0, 7.0, 3.0), p, a);

    float persp = 5.0 / (5.0 - p.z);
    vec2 ndc = p.xy * persp * uScale;
    ndc.x /= uAspect;
    ndc += uOffset;

    vec2 fix = vec2(uAspect, 1.0);
    vec2 d = (ndc - uMouse) * fix;
    float r = length(d) + 0.0001;
    float push = smoothstep(0.2, 0.0, r);
    ndc += d / r * push * 0.07 / fix;

    vec2 e = (ndc - uPulseAt) * fix;
    float er = length(e) + 0.0001;
    float wave = exp(-pow((er - uPulse * 1.7) * 8.0, 2.0)) * exp(-uPulse * 1.4);
    ndc += e / er * wave * 0.07 / fix;

    i *= 0.6 + 0.55 * smoothstep(-1.2, 1.0, p.z);

    gl_Position = vec4(ndc, 0.0, 1.0);
    gl_PointSize = uSize * persp * (0.6 + aSeed.y * 0.8) * (1.0 + wave * 2.0 + push * 0.6);
    vColor = vec4(mix(uCool, uHot, clamp(hot + wave + push * 0.8, 0.0, 1.0)), (i + wave * 0.5) * uDim);
}
`;

const FRAGMENT = `
precision mediump float;
varying vec4 vColor;
void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float halo = max(0.0, 1.0 - d);
    float core = smoothstep(0.42, 0.0, d);
    float v = (halo * halo * 0.6 + core * 0.65) * vColor.a;
    gl_FragColor = vec4(vColor.rgb * v + vec3(core * vColor.a * 0.3), v);
}
`;

const rgb = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);

// The turn and tilt that face the globe halfway between Nepal and the visitor,
// swaying less the further apart they are, so neither slips round the back
function globeView(visitor) {
    const vector = ({ lat, lon }) => {
        const [a, b] = [(lat * Math.PI) / 180, (lon * Math.PI) / 180];
        return [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)];
    };
    const home = vector(NEPAL);
    let middle = vector(visitor).map((value, axis) => value + home[axis]);
    if (Math.hypot(...middle) < 0.2) middle = home; // opposite sides of the world
    const [x, y, z] = middle;
    const tilt = Math.asin(y / Math.hypot(x, y, z));
    const apart = 2 * Math.acos(Math.min(1, Math.hypot(x, y, z) / 2));
    return [-Math.atan2(x, z), Math.max(-0.25, Math.min(0.55, tilt)), 0.4 * Math.max(0.15, 1 - apart / 2.5)];
}

export class Hologram {
    constructor(canvas, { levels, reducedMotion, visitor }) {
        this.ok = false;
        this.canvas = canvas;
        this.still = reducedMotion;
        this.levels = levels;
        this.visitor = visitor;
        this.view = globeView(visitor);

        const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'high-performance' });
        if (!gl) return;
        this.gl = gl;

        this.target = { stage: 0, x: 0.45, y: 0, scale: 0.6, dim: 1, ring: -1, node: -1, text: 0 };
        this.now = { stage: 0, x: 0.45, y: 0, scale: 0.6, dim: 1, text: 0, yaw: 0, pitch: 0 };
        this.pending = null;
        this.ink = 0;
        this.spin = { yaw: 0, pitch: 0, velocity: 0, held: false };
        this.mouse = [9, 9];
        this.pulseAt = [0, 0];
        this.pulseStart = -100000;
        this.cool = rgb('#6fd6ff');
        this.hot = rgb('#ffb547');

        if (!this.build()) return;
        this.ok = true;

        canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
        canvas.addEventListener('webglcontextrestored', () => { this.build(); this.resize(); });
        this.resize();
        this.started = performance.now();
        this.last = this.started;
        const loop = (ms) => {
            this.frame(ms);
            requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
    }

    build() {
        const gl = this.gl;
        const program = gl.createProgram();
        for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
                console.warn('Hologram shader failed:', gl.getShaderInfoLog(shader));
                return false;
            }
            gl.attachShader(program, shader);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            console.warn('Hologram program failed:', gl.getProgramInfoLog(program));
            return false;
        }
        gl.useProgram(program);

        this.count = Math.min(innerWidth, innerHeight) < 700 ? 11000 : 26000;
        const { shapes, seed, meta } = buildShapes(this.count, this.levels, this.visitor);
        const attributes = { a0: shapes[0], a1: shapes[1], a2: shapes[2], a3: shapes[3], a4: shapes[4], aSeed: seed, aMeta: meta };
        for (const [name, data] of Object.entries(attributes)) {
            const location = gl.getAttribLocation(program, name);
            gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
            gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
            gl.enableVertexAttribArray(location);
            gl.vertexAttribPointer(location, 4, gl.FLOAT, false, 0, 0);
        }

        // The one buffer that changes later: where each particle goes to spell words
        this.textBuffer = gl.createBuffer();
        const textLocation = gl.getAttribLocation(program, 'aText');
        gl.bindBuffer(gl.ARRAY_BUFFER, this.textBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, this.count * 16, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(textLocation);
        gl.vertexAttribPointer(textLocation, 4, gl.FLOAT, false, 0, 0);

        this.uniform = {};
        for (const name of ['uTime', 'uStage', 'uAssemble', 'uAspect', 'uScale', 'uSize', 'uDim', 'uRing', 'uNode',
            'uPulse', 'uText', 'uInk', 'uOffset', 'uRot', 'uMouse', 'uPulseAt', 'uGlobe', 'uCool', 'uHot']) {
            this.uniform[name] = gl.getUniformLocation(program, name);
        }

        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.clearColor(0, 0, 0, 0);
        return true;
    }

    resize() {
        if (!this.gl) return;
        const dpr = Math.min(devicePixelRatio || 1, 1.75);
        this.width = this.canvas.clientWidth;
        this.height = this.canvas.clientHeight;
        this.canvas.width = Math.round(this.width * dpr);
        this.canvas.height = Math.round(this.height * dpr);
        this.pointSize = dpr * Math.min(1.35, Math.max(0.9, this.height / 900)) * 3.5;
        this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }

    frame(ms) {
        const gl = this.gl;
        const dt = Math.min(Math.max((ms - this.last) / 1000, 0), 0.05);
        this.last = ms;
        const ease = 1 - Math.exp(-dt * (this.still ? 40 : 4.2));
        const { now, target, spin } = this;
        // New words wait until the old ones have dissolved
        if (this.pending) {
            if (now.text < 0.15) {
                gl.bindBuffer(gl.ARRAY_BUFFER, this.textBuffer);
                gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.pending.points);
                this.ink = this.pending.ink;
                this.pending = null;
                target.text = 1;
            } else {
                target.text = 0;
            }
        }
        for (const key of ['stage', 'x', 'y', 'scale', 'dim', 'text']) now[key] += (target[key] - now[key]) * ease;

        // A dragged hologram coasts, then settles back to face the viewer
        if (!spin.held) {
            spin.yaw += spin.velocity * dt;
            spin.velocity *= Math.exp(-dt * 2.4);
            spin.yaw *= Math.exp(-dt * 0.45);
            spin.pitch *= Math.exp(-dt * 0.8);
        }
        const over = !this.still && Math.abs(this.mouse[0]) <= 1;
        now.yaw += (spin.yaw + (over ? this.mouse[0] * 0.22 : 0) - now.yaw) * ease;
        now.pitch += (spin.pitch - (over ? this.mouse[1] * 0.14 : 0) - now.pitch) * ease;

        const u = this.uniform;
        gl.uniform1f(u.uTime, this.still ? 7 : (ms - this.started) / 1000);
        gl.uniform1f(u.uAssemble, this.still ? 1 : Math.min(1, (ms - this.started) / 2600));
        gl.uniform1f(u.uStage, now.stage);
        gl.uniform1f(u.uAspect, this.width / this.height);
        gl.uniform1f(u.uScale, now.scale);
        gl.uniform1f(u.uSize, this.pointSize);
        gl.uniform1f(u.uDim, now.dim);
        gl.uniform1f(u.uRing, target.ring);
        gl.uniform1f(u.uNode, target.node);
        gl.uniform1f(u.uPulse, (ms - this.pulseStart) / 1000);
        gl.uniform1f(u.uText, now.text);
        // Brightness per particle, so big and small words glow about the same
        const unit = (now.scale * this.height) / 2;
        gl.uniform1f(u.uInk, Math.max(0.34, Math.min(1.1, (this.ink * unit * unit * 0.3) / this.count)));
        gl.uniform2f(u.uOffset, now.x, now.y);
        gl.uniform2f(u.uRot, now.yaw, now.pitch);
        gl.uniform2f(u.uMouse, this.still ? 9 : this.mouse[0], this.still ? 9 : this.mouse[1]);
        gl.uniform2f(u.uPulseAt, this.pulseAt[0], this.pulseAt[1]);
        gl.uniform3fv(u.uGlobe, this.view);
        gl.uniform3fv(u.uCool, this.cool);
        gl.uniform3fv(u.uHot, this.hot);

        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.POINTS, 0, this.count);
        this.onFrame?.(now);
    }

    set(values) {
        if (this.ok) Object.assign(this.target, values);
    }

    // Returns the size of the words so the caller can fit them on screen
    say(text) {
        if (!this.ok) return null;
        this.pending = sampleText(text, this.count);
        return this.pending;
    }

    hush() {
        this.pending = null;
        this.set({ text: 0 });
    }

    pointer(x, y) {
        if (this.ok) this.mouse = [x, y];
    }

    pulse(x, y) {
        if (!this.ok || this.still) return;
        this.pulseAt = [x, y];
        this.pulseStart = performance.now();
    }

    grab(held) {
        if (this.ok) this.spin.held = held;
    }

    drag(dx, dy) {
        if (!this.ok) return;
        this.spin.yaw += dx * 0.008;
        this.spin.pitch = Math.max(-0.8, Math.min(0.8, this.spin.pitch + dy * 0.005));
        this.spin.velocity = dx * 0.25;
    }

    theme(cool, hot) {
        if (!this.ok) return;
        this.cool = rgb(cool);
        this.hot = rgb(hot);
    }
}
