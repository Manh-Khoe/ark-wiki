// utils/gvgMath.ts

function uniformArray(lower: number, upper: number, n: number, rng: () => number) {
    const arr = new Float64Array(n);
    const span = upper - lower;
    for (let i = 0; i < n; i++) arr[i] = lower + span * rng();
    return arr;
}

function quantileSorted(arr: Float64Array | number[], q: number) {
    if (arr.length === 0) return NaN;
    const pos = (arr.length - 1) * q, base = Math.floor(pos), rest = pos - base;
    return arr[base + 1] !== undefined ? arr[base] + rest * (arr[base + 1] - arr[base]) : arr[base];
}

function modeRounded(values: Float64Array | number[]) {
    if (values.length === 0) return NaN;
    const counts = new Map();
    let best = NaN, bestCount = -1;
    for (let i = 0; i < values.length; i++) {
        const k = Math.round(values[i]);
        const c = (counts.get(k) || 0) + 1;
        counts.set(k, c);
        if (c > bestCount) { best = k; bestCount = c; }
    }
    return best;
}

export function computeSpeed(allies: any[], enemies: any[], n: number) {
    const rng = Math.random;
    const allyStart = [], allyEnd = [], enemyStart = [], enemyEnd = [];

    for (const a of allies) {
        allyStart.push(uniformArray(Math.max(a.start - .5, 0), Math.min(a.start + .5, 5), n, rng));
        allyEnd.push(uniformArray(Math.min(a.end - .5, 100), Math.min(a.end + .5, 100), n, rng));
    }
    for (const e of enemies) {
        enemyStart.push(uniformArray(Math.max(e.start - .5, 0), Math.min(e.start + .5, 5), n, rng));
        enemyEnd.push(uniformArray(Math.min(e.end - .5, 100), Math.min(e.end + .5, 100), n, rng));
    }

    const output = [];
    for (let i = 0; i < enemies.length; i++) {
        let enemyMin = 0, enemyMax = Infinity;
        const speedSets = [];
        for (let j = 0; j < allies.length; j++) {
            const speeds = new Float64Array(n);
            let minS = Infinity, maxS = -Infinity;
            for (let k = 0; k < n; k++) {
                const denom = allyEnd[j][k] - allyStart[j][k];
                const s = denom === 0 ? NaN : ((enemyEnd[i][k] - enemyStart[i][k]) / denom) * allies[j].speed;
                speeds[k] = s;
                if (Number.isFinite(s)) {
                    if (s < minS) minS = s;
                    if (s > maxS) maxS = s;
                }
            }
            enemyMin = Math.max(enemyMin, minS);
            enemyMax = Math.min(enemyMax, maxS);
            speedSets.push(speeds);
        }

        const lo = Math.min(enemyMin, enemyMax), hi = Math.max(enemyMin, enemyMax);
        const filtered = [], allFinite = [];
        for (const set of speedSets) {
            for (let k = 0; k < set.length; k++) {
                const s = set[k];
                if (!Number.isFinite(s)) continue;
                allFinite.push(s);
                if (s >= lo && s <= hi) filtered.push(s);
            }
        }

        const statValues = filtered.length ? filtered : allFinite;
        let sum = 0;
        for (const v of statValues) sum += v;
        statValues.sort((a, b) => a - b);

        output.push({
            enemy: enemies[i].name || '(không tên)',
            min: lo, max: hi,
            mean: statValues.length ? sum / statValues.length : NaN,
            median: quantileSorted(statValues, .5),
            mode: modeRounded(statValues),
            allyMin: hi / .95,
            usedFallback: !filtered.length && allFinite.length > 0
        });
    }
    return output;
}