// Mide un proceso del servidor mientras corre: CPU, memoria y cuánto lo frena el límite del plan.
// Los límites (0,1 CPU y 512 MB, los de Render gratis) se ponen con cgroups, igual que los pone un hosting con
// contenedores: el proceso corre a toda velocidad hasta gastar su parte de cada 100 ms y queda congelado hasta la próxima.
// Hace falta Linux y ser root; si no se puede, mide sin límite y lo dice.
import fs from 'node:fs';

const V1 = '/sys/fs/cgroup/cpu', V2 = '/sys/fs/cgroup';
const HZ = 100; // clock ticks de /proc (siempre 100 en Linux)
const leer = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };

/** Pone límites al proceso. cpu: núcleos (0.1); mem: MB. Devuelve { ok, frenado() → [ciclos frenados, ciclos], soltar() }. */
export function limitar(pid, { cpu = 0, mem = 0 } = {}) {
  const nombre = `carga-${pid}`, hechos = [];
  const crear = (dir, valores) => {
    fs.mkdirSync(dir); hechos.push(dir);
    for (const [f, v] of valores) fs.writeFileSync(`${dir}/${f}`, String(v));
    fs.writeFileSync(`${dir}/cgroup.procs`, String(pid));
    return dir;
  };
  let caja = null;
  try {
    if (fs.existsSync(`${V1}/cpu.cfs_quota_us`) || fs.existsSync(`${V1}/cgroup.procs`)) {
      if (cpu) caja = crear(`${V1}/${nombre}`, [['cpu.cfs_period_us', 100000], ['cpu.cfs_quota_us', Math.round(cpu * 100000)]]);
      if (mem) crear(`/sys/fs/cgroup/memory/${nombre}`, [['memory.limit_in_bytes', mem * 1048576]]);
    } else if (cpu || mem) {
      caja = crear(`${V2}/${nombre}`, [...(cpu ? [['cpu.max', `${Math.round(cpu * 100000)} 100000`]] : []), ...(mem ? [['memory.max', mem * 1048576]] : [])]);
    }
  } catch (e) { console.log(`(no se pudo poner el límite: ${e.message}. Se mide sin límite)`); caja = null; cpu = 0; }
  const ok = !!caja || (!cpu && !mem);
  return {
    ok,
    frenado: () => { const s = caja ? leer(`${caja}/cpu.stat`) : ''; return [+(/nr_throttled (\d+)/.exec(s)?.[1] || 0), +(/nr_periods (\d+)/.exec(s)?.[1] || 0)]; },
    soltar: () => { for (const d of hechos) try { fs.rmdirSync(d); } catch { /* todavía tiene el proceso */ } },
  };
}

/** Segundos de CPU gastados y MB de memoria del proceso. */
export function uso(pid) {
  const s = leer(`/proc/${pid}/stat`), c = s.slice(s.lastIndexOf(')') + 2).split(' ');
  const st = leer(`/proc/${pid}/status`);
  return { cpu: (+c[11] + +c[12]) / HZ || 0, mb: +(/VmRSS:\s+(\d+)/.exec(st)?.[1] || 0) / 1024 };
}

export const pct = (l, p) => { if (!l.length) return NaN; const o = [...l].sort((a, b) => a - b); return o[Math.min(o.length - 1, Math.floor(o.length * p))]; };
