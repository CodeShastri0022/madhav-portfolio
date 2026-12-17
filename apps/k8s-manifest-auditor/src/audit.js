// Kubernetes manifest auditor: checks workloads against the Pod Security Standards (Baseline and
// Restricted, as published at kubernetes.io/docs/concepts/security/pod-security-standards), plus
// common hardening, Service and RBAC checks; and rewrites a manifest to fix what can be fixed safely.
// No dependencies.

// ---------- where the pod template lives ----------

const TEMPLATE_PATH = {
  Pod: [],
  Deployment: ["spec", "template"], ReplicaSet: ["spec", "template"], StatefulSet: ["spec", "template"],
  DaemonSet: ["spec", "template"], Job: ["spec", "template"], ReplicationController: ["spec", "template"],
  CronJob: ["spec", "jobTemplate", "spec", "template"],
};

const get = (o, path) => path.reduce((v, k) => (v == null ? undefined : v[k]), o);

/** Returns { meta, spec, prefix } for a workload's pod, or null for other kinds. */
export function podOf(obj) {
  const path = TEMPLATE_PATH[obj?.kind];
  if (!path) return null;
  const tpl = path.length ? get(obj, path) : obj;
  if (!tpl || typeof tpl !== "object") return null;
  return { meta: tpl.metadata ?? {}, spec: tpl.spec ?? {}, prefix: path.join(".") };
}

const CONTAINER_LISTS = ["containers", "initContainers", "ephemeralContainers"];
function* containers(spec) {
  for (const list of CONTAINER_LISTS) {
    const arr = spec[list];
    if (Array.isArray(arr)) for (let i = 0; i < arr.length; i++) if (arr[i] && typeof arr[i] === "object") yield { c: arr[i], list, i, path: `${list}[${i}]` };
  }
}

// ---------- policy tables (from the Pod Security Standards page) ----------

export const BASELINE_CAPS = new Set(["AUDIT_WRITE", "CHOWN", "DAC_OVERRIDE", "FOWNER", "FSETID", "KILL", "MKNOD", "NET_BIND_SERVICE", "SETFCAP", "SETGID", "SETPCAP", "SETUID", "SYS_CHROOT"]);
export const SAFE_SYSCTLS = new Set([
  "kernel.shm_rmid_forced", "net.ipv4.ip_local_port_range", "net.ipv4.ip_unprivileged_port_start", "net.ipv4.tcp_syncookies",
  "net.ipv4.ping_group_range", "net.ipv4.ip_local_reserved_ports", "net.ipv4.tcp_keepalive_time", "net.ipv4.tcp_fin_timeout",
  "net.ipv4.tcp_keepalive_intvl", "net.ipv4.tcp_keepalive_probes", "net.ipv4.tcp_rmem", "net.ipv4.tcp_wmem",
  "net.ipv4.tcp_slow_start_after_idle", "net.ipv4.tcp_notsent_lowat",
]);
export const SELINUX_TYPES = new Set(["", "container_t", "container_init_t", "container_kvm_t", "container_engine_t"]);
export const RESTRICTED_VOLUMES = ["configMap", "csi", "downwardAPI", "emptyDir", "ephemeral", "persistentVolumeClaim", "projected", "secret"];
const PROBE_HOSTS = [["livenessProbe", "httpGet"], ["readinessProbe", "httpGet"], ["startupProbe", "httpGet"], ["livenessProbe", "tcpSocket"], ["readinessProbe", "tcpSocket"], ["startupProbe", "tcpSocket"], ["lifecycle", "postStart", "tcpSocket"], ["lifecycle", "preStop", "tcpSocket"], ["lifecycle", "postStart", "httpGet"], ["lifecycle", "preStop", "httpGet"]];

/** Every check: id, the profile it belongs to, severity, and a one-line description of the fix. */
export const RULES = {
  "PSS-HOST-PROCESS": { level: "baseline", severity: "critical", title: "Windows HostProcess container", fix: "Remove windowsOptions.hostProcess." },
  "PSS-HOST-NAMESPACES": { level: "baseline", severity: "critical", title: "Shares a host namespace", fix: "Remove hostNetwork, hostPID and hostIPC." },
  "PSS-PRIVILEGED": { level: "baseline", severity: "critical", title: "Privileged container", fix: "Remove privileged: true." },
  "PSS-CAPABILITIES-BASELINE": { level: "baseline", severity: "high", title: "Adds a capability outside the baseline set", fix: "Remove the capability from capabilities.add." },
  "PSS-HOST-PATH": { level: "baseline", severity: "critical", title: "hostPath volume", fix: "Replace with emptyDir, a ConfigMap or a PersistentVolumeClaim. Review: the data source changes." },
  "PSS-HOST-PORTS": { level: "baseline", severity: "high", title: "Binds a host port", fix: "Remove hostPort and expose the port through a Service." },
  "PSS-HOST-PROBES": { level: "baseline", severity: "medium", title: "Probe or hook targets another host", fix: "Remove the host field so the check targets the pod itself." },
  "PSS-APPARMOR": { level: "baseline", severity: "high", title: "AppArmor disabled or overridden", fix: "Use RuntimeDefault or a Localhost profile." },
  "PSS-SELINUX": { level: "baseline", severity: "high", title: "Custom SELinux user, role or type", fix: "Remove seLinuxOptions.user and role; use an allowed type." },
  "PSS-PROC-MOUNT": { level: "baseline", severity: "high", title: "Unmasked /proc", fix: "Remove procMount (Default masks /proc)." },
  "PSS-SECCOMP-BASELINE": { level: "baseline", severity: "high", title: "Seccomp set to Unconfined", fix: "Use RuntimeDefault." },
  "PSS-SYSCTLS": { level: "baseline", severity: "high", title: "Unsafe sysctl", fix: "Remove sysctls outside the namespaced safe set." },
  "PSS-VOLUME-TYPES": { level: "restricted", severity: "medium", title: "Volume type not allowed by Restricted", fix: "Use configMap, csi, downwardAPI, emptyDir, ephemeral, persistentVolumeClaim, projected or secret." },
  "PSS-PRIV-ESCALATION": { level: "restricted", severity: "high", title: "Privilege escalation not disabled", fix: "Set allowPrivilegeEscalation: false." },
  "PSS-RUN-AS-NON-ROOT": { level: "restricted", severity: "high", title: "Not required to run as non-root", fix: "Set runAsNonRoot: true in the pod securityContext." },
  "PSS-RUN-AS-USER-ROOT": { level: "restricted", severity: "high", title: "Runs as user 0 (root)", fix: "Remove runAsUser: 0 and run as a non-zero UID." },
  "PSS-SECCOMP-RESTRICTED": { level: "restricted", severity: "medium", title: "No seccomp profile set", fix: "Set seccompProfile.type: RuntimeDefault in the pod securityContext." },
  "PSS-CAPABILITIES-RESTRICTED": { level: "restricted", severity: "medium", title: "Capabilities not dropped", fix: "Drop ALL and add back at most NET_BIND_SERVICE." },
  "HARD-IMAGE-TAG": { level: "hardening", severity: "medium", title: "Image not pinned", fix: "Use a fixed version tag, or better a @sha256 digest. Needs a human: the right version isn't knowable here." },
  "HARD-RESOURCES": { level: "hardening", severity: "medium", title: "Missing resource requests or memory limit", fix: "Set requests.cpu, requests.memory and limits.memory. Needs a human: sizes depend on the app." },
  "HARD-PROBES": { level: "hardening", severity: "low", title: "No readiness or liveness probe", fix: "Add probes so traffic and restarts follow the app's real health. Needs a human." },
  "HARD-READ-ONLY-ROOT": { level: "hardening", severity: "low", title: "Writable root filesystem", fix: "Set readOnlyRootFilesystem: true and mount emptyDir where the app writes." },
  "HARD-SA-TOKEN": { level: "hardening", severity: "low", title: "Service account token mounted", fix: "Set automountServiceAccountToken: false unless the pod calls the Kubernetes API." },
  "HARD-SECRET-IN-ENV": { level: "hardening", severity: "high", title: "Secret-looking value written in the manifest", fix: "Move it to a Secret and use valueFrom.secretKeyRef. Needs a human, and rotate the value." },
  "HARD-DEFAULT-NAMESPACE": { level: "hardening", severity: "low", title: "No namespace, or the default namespace", fix: "Set metadata.namespace so policies and quotas apply." },
  "NET-EXPOSED-SERVICE": { level: "hardening", severity: "medium", title: "Service exposed outside the cluster", fix: "Confirm this is meant to be public; prefer ClusterIP behind an Ingress with TLS." },
  "RBAC-WILDCARD": { level: "rbac", severity: "critical", title: "Wildcard in an RBAC rule", fix: "List the exact apiGroups, resources and verbs needed." },
  "RBAC-ESCALATION-VERBS": { level: "rbac", severity: "high", title: "Grants bind, escalate or impersonate", fix: "Remove these verbs: they let the holder gain permissions it wasn't given." },
  "RBAC-SECRETS-READ": { level: "rbac", severity: "medium", title: "Can read Secrets", fix: "Limit with resourceNames, or avoid reading Secrets through the API." },
  "RBAC-CLUSTER-ADMIN": { level: "rbac", severity: "critical", title: "Binds cluster-admin", fix: "Bind a role with only the permissions needed." },
};

export const SEVERITY_ORDER = ["critical", "high", "medium", "low"];
const SECRET_NAME = /(PASSW(OR)?D|SECRET|TOKEN|API_?KEY|PRIVATE_?KEY|CREDENTIAL)/i;

// ---------- audit ----------

/**
 * Audits one parsed object. Returns findings: { rule, level, severity, title, fix, path, detail }.
 * `path` is a dotted path into the object, e.g. spec.template.spec.containers[0].securityContext.privileged.
 */
export function auditObject(obj) {
  const out = [];
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return out;
  const add = (rule, path, detail) => out.push({ rule, ...RULES[rule], path, detail });
  const pod = podOf(obj);
  const ns = obj.metadata?.namespace;
  const namespaced = !["ClusterRole", "ClusterRoleBinding", "Namespace", "PersistentVolume", "StorageClass", "CustomResourceDefinition"].includes(obj.kind);
  if (namespaced && obj.kind && (ns === undefined || ns === "default")) add("HARD-DEFAULT-NAMESPACE", "metadata.namespace", ns === "default" ? "namespace: default" : "no namespace set");

  if (pod) auditPod(pod, obj.kind, add);
  if (obj.kind === "Service" && ["LoadBalancer", "NodePort"].includes(obj.spec?.type)) add("NET-EXPOSED-SERVICE", "spec.type", `type: ${obj.spec.type}`);
  if (obj.kind === "Role" || obj.kind === "ClusterRole") auditRules(obj, add);
  if ((obj.kind === "RoleBinding" || obj.kind === "ClusterRoleBinding") && obj.roleRef?.kind === "ClusterRole" && obj.roleRef?.name === "cluster-admin") add("RBAC-CLUSTER-ADMIN", "roleRef.name", `${(obj.subjects ?? []).map((s) => `${s.kind} ${s.namespace ? s.namespace + "/" : ""}${s.name}`).join(", ") || "no subjects"}`);
  return out;
}

function auditPod({ meta, spec, prefix }, kind, add) {
  const P = (s) => (prefix ? `${prefix}.spec.${s}` : `spec.${s}`);
  const M = (s) => (prefix ? `${prefix}.metadata.${s}` : `metadata.${s}`);
  const psc = spec.securityContext ?? {};
  const windows = spec.os?.name === "windows";

  // Baseline
  if (psc.windowsOptions?.hostProcess === true) add("PSS-HOST-PROCESS", P("securityContext.windowsOptions.hostProcess"), "pod");
  for (const k of ["hostNetwork", "hostPID", "hostIPC"]) if (spec[k] === true) add("PSS-HOST-NAMESPACES", P(k), `${k}: true`);
  for (const [i, v] of (Array.isArray(spec.volumes) ? spec.volumes : []).entries()) {
    if (!v || typeof v !== "object") continue;
    if (v.hostPath != null) add("PSS-HOST-PATH", P(`volumes[${i}].hostPath`), `volume "${v.name}" mounts ${v.hostPath.path ?? "a host path"}`);
    const types = Object.keys(v).filter((k) => k !== "name" && v[k] != null);
    if (!types.some((t) => RESTRICTED_VOLUMES.includes(t))) add("PSS-VOLUME-TYPES", P(`volumes[${i}]`), `volume "${v.name}" is ${types.join(", ") || "of no type"}`);
  }
  for (const s of Array.isArray(psc.sysctls) ? psc.sysctls : []) if (!SAFE_SYSCTLS.has(s?.name)) add("PSS-SYSCTLS", P("securityContext.sysctls"), String(s?.name));
  checkSeLinux(psc.seLinuxOptions, P("securityContext.seLinuxOptions"), "pod", add);
  checkAppArmor(psc.appArmorProfile?.type, P("securityContext.appArmorProfile.type"), "pod", add);
  for (const [k, v] of Object.entries(meta.annotations ?? {})) if (k.startsWith("container.apparmor.security.beta.kubernetes.io/") && !(v === "runtime/default" || String(v).startsWith("localhost/"))) add("PSS-APPARMOR", M(`annotations["${k}"]`), `annotation set to ${v}`);
  if (psc.seccompProfile?.type === "Unconfined") add("PSS-SECCOMP-BASELINE", P("securityContext.seccompProfile.type"), "pod");
  if (psc.runAsUser === 0) add("PSS-RUN-AS-USER-ROOT", P("securityContext.runAsUser"), "pod");

  let allNonRoot = true, allSeccomp = true;
  for (const { c, path, list } of containers(spec)) {
    const sc = c.securityContext ?? {}, cp = (s) => P(`${path}.${s}`), who = `${list === "containers" ? "container" : list.replace(/s$/, "")} "${c.name}"`;
    if (sc.windowsOptions?.hostProcess === true) add("PSS-HOST-PROCESS", cp("securityContext.windowsOptions.hostProcess"), who);
    if (sc.privileged === true) add("PSS-PRIVILEGED", cp("securityContext.privileged"), who);
    const caps = sc.capabilities ?? {}, added = Array.isArray(caps.add) ? caps.add : [];
    const extra = added.filter((x) => !BASELINE_CAPS.has(x));
    if (extra.length) add("PSS-CAPABILITIES-BASELINE", cp("securityContext.capabilities.add"), `${who} adds ${extra.join(", ")}`);
    for (const [j, port] of (Array.isArray(c.ports) ? c.ports : []).entries()) if (port?.hostPort != null && port.hostPort !== 0) add("PSS-HOST-PORTS", cp(`ports[${j}].hostPort`), `${who} binds host port ${port.hostPort}`);
    for (const hp of PROBE_HOSTS) { const h = get(c, [...hp, "host"]); if (h != null && h !== "") add("PSS-HOST-PROBES", cp(`${hp.join(".")}.host`), `${who} → ${h}`); }
    checkSeLinux(sc.seLinuxOptions, cp("securityContext.seLinuxOptions"), who, add);
    checkAppArmor(sc.appArmorProfile?.type, cp("securityContext.appArmorProfile.type"), who, add);
    if (sc.procMount != null && sc.procMount !== "Default") add("PSS-PROC-MOUNT", cp("securityContext.procMount"), `${who}: ${sc.procMount}`);
    if (sc.seccompProfile?.type === "Unconfined") add("PSS-SECCOMP-BASELINE", cp("securityContext.seccompProfile.type"), who);

    // Restricted (privilege escalation, seccomp and capabilities apply to Linux pods only)
    if (!windows && sc.allowPrivilegeEscalation !== false) add("PSS-PRIV-ESCALATION", cp("securityContext.allowPrivilegeEscalation"), `${who}: ${sc.allowPrivilegeEscalation === true ? "explicitly true" : "not set"}`);
    if (sc.runAsUser === 0) add("PSS-RUN-AS-USER-ROOT", cp("securityContext.runAsUser"), who);
    if (sc.runAsNonRoot === false || (sc.runAsNonRoot !== true && psc.runAsNonRoot !== true)) allNonRoot = false;
    const st = sc.seccompProfile?.type;
    if (!(st === "RuntimeDefault" || st === "Localhost")) allSeccomp = false;
    if (!windows) {
      const drop = Array.isArray(caps.drop) ? caps.drop : [];
      const badAdd = added.filter((x) => x !== "NET_BIND_SERVICE");
      if (!drop.includes("ALL") || badAdd.length) add("PSS-CAPABILITIES-RESTRICTED", cp("securityContext.capabilities"), `${who}${!drop.includes("ALL") ? " does not drop ALL" : ""}${badAdd.length ? `${!drop.includes("ALL") ? " and" : ""} adds ${badAdd.join(", ")}` : ""}`);
    }

    // Hardening (regular containers only; init containers are short-lived by design)
    if (list === "containers") {
      const img = String(c.image ?? "");
      if (!img.includes("@sha256:")) {
        const last = img.split("/").pop();
        if (!last.includes(":") || last.endsWith(":latest")) add("HARD-IMAGE-TAG", cp("image"), `${who}: ${img || "no image"}`);
      }
      const r = c.resources ?? {};
      const missing = [["requests", "cpu"], ["requests", "memory"], ["limits", "memory"]].filter(([a, b]) => r[a]?.[b] == null).map((x) => x.join("."));
      if (missing.length) add("HARD-RESOURCES", cp("resources"), `${who} has no ${missing.join(", ")}`);
      if (!["Job", "CronJob"].includes(kind) && !c.readinessProbe && !c.livenessProbe) add("HARD-PROBES", cp("readinessProbe"), who);
      if (sc.readOnlyRootFilesystem !== true) add("HARD-READ-ONLY-ROOT", cp("securityContext.readOnlyRootFilesystem"), who);
    } else if (list === "initContainers") {
      const img = String(c.image ?? ""), last = img.split("/").pop();
      if (!img.includes("@sha256:") && (!last.includes(":") || last.endsWith(":latest"))) add("HARD-IMAGE-TAG", cp("image"), `${who}: ${img || "no image"}`);
    }
    for (const [j, e] of (Array.isArray(c.env) ? c.env : []).entries()) if (e && SECRET_NAME.test(String(e.name)) && typeof e.value === "string" && e.value !== "") add("HARD-SECRET-IN-ENV", cp(`env[${j}].value`), `${who}: ${e.name} is set to a literal value`);
  }
  if (psc.runAsNonRoot === false) allNonRoot = false;
  if (!allNonRoot) add("PSS-RUN-AS-NON-ROOT", P("securityContext.runAsNonRoot"), psc.runAsNonRoot === false ? "explicitly false" : "not set for every container");
  const pst = psc.seccompProfile?.type;
  if (!windows && !(pst === "RuntimeDefault" || pst === "Localhost") && !allSeccomp) add("PSS-SECCOMP-RESTRICTED", P("securityContext.seccompProfile.type"), "not set at pod level or for every container");
  if (spec.automountServiceAccountToken !== false) add("HARD-SA-TOKEN", P("automountServiceAccountToken"), "token mounted");
}

function checkSeLinux(o, path, who, add) {
  if (!o) return;
  if (o.type != null && !SELINUX_TYPES.has(o.type)) add("PSS-SELINUX", `${path}.type`, `${who}: type ${o.type}`);
  if (o.user != null && o.user !== "") add("PSS-SELINUX", `${path}.user`, `${who}: user ${o.user}`);
  if (o.role != null && o.role !== "") add("PSS-SELINUX", `${path}.role`, `${who}: role ${o.role}`);
}
function checkAppArmor(type, path, who, add) {
  if (type != null && type !== "RuntimeDefault" && type !== "Localhost") add("PSS-APPARMOR", path, `${who}: ${type}`);
}

function auditRules(obj, add) {
  for (const [i, r] of (Array.isArray(obj.rules) ? obj.rules : []).entries()) {
    if (!r) continue;
    const arr = (k) => (Array.isArray(r[k]) ? r[k] : []);
    const wild = ["apiGroups", "resources", "verbs"].filter((k) => arr(k).includes("*"));
    if (wild.length) add("RBAC-WILDCARD", `rules[${i}]`, `* in ${wild.join(", ")}`);
    const esc = arr("verbs").filter((v) => ["bind", "escalate", "impersonate"].includes(v));
    if (esc.length) add("RBAC-ESCALATION-VERBS", `rules[${i}].verbs`, esc.join(", "));
    const readsSecrets = (arr("resources").includes("secrets") || arr("resources").includes("*")) && arr("verbs").some((v) => ["get", "list", "watch", "*"].includes(v)) && (arr("apiGroups").includes("") || arr("apiGroups").includes("*"));
    if (readsSecrets && !arr("resourceNames").length) add("RBAC-SECRETS-READ", `rules[${i}]`, arr("verbs").join(", "));
  }
}

/** The Pod Security Standards level a workload meets: "restricted", "baseline" or "privileged". */
export function pssLevel(findings) {
  if (findings.some((f) => f.level === "baseline")) return "privileged";
  if (findings.some((f) => f.level === "restricted")) return "baseline";
  return "restricted";
}

/** Audits every document of a parsed stream. */
export function auditDocuments(docs) {
  return docs.map((d, idx) => {
    const v = d.value ?? d;
    const findings = auditObject(v).sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity));
    return { index: idx, line: d.line, kind: v?.kind ?? "(unknown)", name: v?.metadata?.name ?? "(unnamed)", namespace: v?.metadata?.namespace, workload: !!podOf(v), level: podOf(v) ? pssLevel(findings) : null, findings };
  });
}

/** A 0–100 score: each finding costs points by severity, and the total is capped at zero. */
export function score(results) {
  const cost = { critical: 25, high: 10, medium: 4, low: 1 };
  const total = results.reduce((s, r) => s + r.findings.reduce((a, f) => a + cost[f.severity], 0), 0);
  return Math.max(0, 100 - total);
}

// ---------- automatic fixes ----------

const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
const prune = (o, k) => { if (o && typeof o === "object" && o[k] !== undefined) { delete o[k]; return true; } return false; };
const emptyThen = (parent, k) => { const o = parent[k]; if (o && typeof o === "object" && !Array.isArray(o) && !Object.keys(o).length) delete parent[k]; };

/**
 * Returns { fixed, changes, manual }. `fixed` is a deep copy with every safe Pod Security fix applied
 * (enough to meet Restricted unless a fix needs a human); `changes` lists each edit; `manual`
 * lists findings that remain and need a decision (image versions, resource sizes, secrets).
 * hostPath volumes are replaced by emptyDir and flagged in `changes` for review, since that changes
 * what the pod sees.
 */
export function autofix(obj, { runAsUser = 10001 } = {}) {
  const fixed = clone(obj), changes = [];
  const note = (path, what) => changes.push({ path, what });
  const pod = podOf(fixed);
  if (pod) {
    const { spec, meta, prefix } = pod;
    const P = (s) => (prefix ? `${prefix}.spec.${s}` : `spec.${s}`);
    const windows = spec.os?.name === "windows";
    for (const k of ["hostNetwork", "hostPID", "hostIPC"]) if (spec[k] === true) { delete spec[k]; note(P(k), `removed ${k}`); }
    spec.securityContext ??= {};
    const psc = spec.securityContext;
    if (psc.windowsOptions?.hostProcess === true) { delete psc.windowsOptions.hostProcess; emptyThen(psc, "windowsOptions"); note(P("securityContext.windowsOptions.hostProcess"), "removed hostProcess"); }
    if (Array.isArray(psc.sysctls)) {
      const keep = psc.sysctls.filter((s) => SAFE_SYSCTLS.has(s?.name));
      if (keep.length !== psc.sysctls.length) { note(P("securityContext.sysctls"), `removed unsafe sysctls: ${psc.sysctls.filter((s) => !SAFE_SYSCTLS.has(s?.name)).map((s) => s?.name).join(", ")}`); if (keep.length) psc.sysctls = keep; else delete psc.sysctls; }
    }
    fixSeLinux(psc, P("securityContext"), note);
    if (psc.appArmorProfile?.type != null && !["RuntimeDefault", "Localhost"].includes(psc.appArmorProfile.type)) { psc.appArmorProfile = { type: "RuntimeDefault" }; note(P("securityContext.appArmorProfile"), "set to RuntimeDefault"); }
    for (const k of Object.keys(meta.annotations ?? {})) {
      const v = meta.annotations[k];
      if (k.startsWith("container.apparmor.security.beta.kubernetes.io/") && !(v === "runtime/default" || String(v).startsWith("localhost/"))) { meta.annotations[k] = "runtime/default"; note(`${prefix ? prefix + "." : ""}metadata.annotations`, `AppArmor annotation ${k} set to runtime/default`); }
    }
    if (Array.isArray(spec.volumes)) spec.volumes.forEach((v, i) => {
      if (v?.hostPath != null) { delete v.hostPath; v.emptyDir = {}; note(P(`volumes[${i}]`), `hostPath replaced by emptyDir (REVIEW: "${v.name}" no longer sees the node's files)`); }
      else if (v && !Object.keys(v).some((k) => RESTRICTED_VOLUMES.includes(k))) changes.push({ path: P(`volumes[${i}]`), what: `volume type not allowed by Restricted; left unchanged`, manual: true });
    });
    if (psc.runAsUser === 0) { psc.runAsUser = runAsUser; note(P("securityContext.runAsUser"), `runAsUser 0 → ${runAsUser}`); }
    if (psc.runAsNonRoot !== true) { psc.runAsNonRoot = true; note(P("securityContext.runAsNonRoot"), "set runAsNonRoot: true"); }
    if (!windows && !["RuntimeDefault", "Localhost"].includes(psc.seccompProfile?.type)) { psc.seccompProfile = { type: "RuntimeDefault" }; note(P("securityContext.seccompProfile"), "set seccompProfile RuntimeDefault"); }
    if (spec.automountServiceAccountToken !== false) { spec.automountServiceAccountToken = false; note(P("automountServiceAccountToken"), "set automountServiceAccountToken: false (REVIEW if the pod calls the Kubernetes API)"); }

    for (const { c, path, list } of containers(spec)) {
      const cp = (s) => P(`${path}.${s}`);
      c.securityContext ??= {};
      const sc = c.securityContext;
      if (prune(sc, "privileged")) note(cp("securityContext.privileged"), "removed privileged");
      if (sc.windowsOptions?.hostProcess === true) { delete sc.windowsOptions.hostProcess; emptyThen(sc, "windowsOptions"); note(cp("securityContext.windowsOptions.hostProcess"), "removed hostProcess"); }
      if (Array.isArray(c.ports)) c.ports.forEach((p, j) => { if (p?.hostPort != null && p.hostPort !== 0) { delete p.hostPort; note(cp(`ports[${j}].hostPort`), "removed hostPort"); } });
      for (const hp of PROBE_HOSTS) { const o = get(c, hp); if (o && o.host != null && o.host !== "") { delete o.host; note(cp(`${hp.join(".")}.host`), "removed host"); } }
      fixSeLinux(sc, cp("securityContext"), note);
      if (sc.appArmorProfile?.type != null && !["RuntimeDefault", "Localhost"].includes(sc.appArmorProfile.type)) { sc.appArmorProfile = { type: "RuntimeDefault" }; note(cp("securityContext.appArmorProfile"), "set to RuntimeDefault"); }
      if (sc.procMount != null && sc.procMount !== "Default") { delete sc.procMount; note(cp("securityContext.procMount"), "removed procMount"); }
      if (sc.seccompProfile?.type === "Unconfined") { delete sc.seccompProfile; note(cp("securityContext.seccompProfile"), "removed Unconfined (pod default RuntimeDefault applies)"); }
      if (sc.runAsUser === 0) {
        delete sc.runAsUser;
        if (psc.runAsUser === undefined) psc.runAsUser = runAsUser;
        note(cp("securityContext.runAsUser"), `removed runAsUser 0; the pod runs as UID ${psc.runAsUser}`);
      }
      if (sc.runAsNonRoot === false) { delete sc.runAsNonRoot; note(cp("securityContext.runAsNonRoot"), "removed runAsNonRoot: false"); }
      if (!windows) {
        if (sc.allowPrivilegeEscalation !== false) { sc.allowPrivilegeEscalation = false; note(cp("securityContext.allowPrivilegeEscalation"), "set allowPrivilegeEscalation: false"); }
        sc.capabilities ??= {};
        const caps = sc.capabilities;
        if (Array.isArray(caps.add) && caps.add.some((x) => x !== "NET_BIND_SERVICE")) {
          const keep = caps.add.filter((x) => x === "NET_BIND_SERVICE");
          note(cp("securityContext.capabilities.add"), `removed ${caps.add.filter((x) => x !== "NET_BIND_SERVICE").join(", ")}`);
          if (keep.length) caps.add = keep; else delete caps.add;
        }
        if (!(Array.isArray(caps.drop) && caps.drop.includes("ALL"))) { caps.drop = ["ALL"]; note(cp("securityContext.capabilities.drop"), "dropped ALL capabilities"); }
      }
      if (list === "containers" && sc.readOnlyRootFilesystem !== true) { sc.readOnlyRootFilesystem = true; note(cp("securityContext.readOnlyRootFilesystem"), "set readOnlyRootFilesystem: true (REVIEW: mount an emptyDir where the app writes)"); }
    }
    emptyThen(spec, "securityContext");
  }
  const manual = auditObject(fixed);
  return { fixed, changes, manual };
}

function fixSeLinux(sc, path, note) {
  const o = sc.seLinuxOptions;
  if (!o) return;
  for (const k of ["user", "role"]) if (o[k] != null && o[k] !== "") { delete o[k]; note(`${path}.seLinuxOptions.${k}`, `removed SELinux ${k}`); }
  if (o.type != null && !SELINUX_TYPES.has(o.type)) { delete o.type; note(`${path}.seLinuxOptions.type`, "removed SELinux type"); }
  emptyThen(sc, "seLinuxOptions");
}

// ---------- line diff (longest common subsequence) ----------

export function diffLines(a, b) {
  const A = a.split("\n"), B = b.split("\n"), n = A.length, m = B.length;
  const L = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) { out.push([" ", A[i]]); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) out.push(["-", A[i++]]);
    else out.push(["+", B[j++]]);
  }
  while (i < n) out.push(["-", A[i++]]);
  while (j < m) out.push(["+", B[j++]]);
  return out;
}
