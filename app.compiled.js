const {
  useState,
  useEffect,
  useRef
} = React;
const _store = {
  get: async k => {
    const v = localStorage.getItem(k);
    return v === null ? null : {
      key: k,
      value: v
    };
  },
  set: async (k, v) => {
    localStorage.setItem(k, v);
    return {
      key: k,
      value: v
    };
  }
};
window.storage = window.storage || _store;

// ---------- Helpers ----------
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const todayISO = () => new Date().toISOString();
const fmtDate = iso => new Date(iso).toLocaleDateString("fr-FR", {
  day: "2-digit",
  month: "short",
  year: "numeric"
});
const fmtDateTime = iso => new Date(iso).toLocaleString("fr-FR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit"
});
const normalize = s => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// Affiche "Prénom NOM" — compatible données existantes (name) et nouveau format (prenom+nom)
function studentDisplayName(s) {
  if (s && (s.prenom || s.nom)) return `${s.prenom || ""} ${s.nom || ""}`.trim();
  return s?.name || "";
}

// Affiche "NOM Prénom" pour les listes — compatible données existantes
function studentDisplayNameReversed(s) {
  if (s && (s.prenom || s.nom)) return `${s.nom || ""} ${s.prenom || ""}`.trim();
  return s?.name || "";
}

// Nom de famille utilisé pour le tri alphabétique — si absent (anciennes données),
// on retombe sur le dernier mot du champ name complet.
function studentLastName(s) {
  if (s && s.nom) return s.nom;
  const parts = (s?.name || "").trim().split(" ");
  return parts.length > 1 ? parts.slice(1).join(" ") : s?.name || "";
}

// Pluralise un mot d'unité simple ("page" -> "pages", "ligne" -> "lignes")
function pluralize(word, count) {
  if (!word) return "";
  if (count <= 1) return word;
  return /[sxz]$/i.test(word) ? word : `${word}s`;
}

// Pour les chaînes déjà stockées sous forme "Prénom Nom" (ex: punitions déjà
// enregistrées) : inverse en "Nom Prénom" pour l'affichage dans les listes.
function reverseName(full) {
  const parts = (full || "").trim().split(" ");
  if (parts.length < 2) return full || "";
  return `${parts.slice(1).join(" ")} ${parts[0]}`;
}
const DEFAULT_MOTIFS = [{
  id: uid(),
  label: "Bavardage",
  pages: 2,
  unit: "page",
  maxWarnings: 0
}, {
  id: uid(),
  label: "Devoirs non faits",
  pages: 3,
  unit: "page",
  maxWarnings: 0
}, {
  id: uid(),
  label: "Insolence",
  pages: 5,
  unit: "page",
  maxWarnings: 0
}, {
  id: uid(),
  label: "Retard",
  pages: 1,
  unit: "page",
  maxWarnings: 0
}];
const STORAGE_KEY = "carnet-punitions-data-v1";
const DEFAULT_TRIMESTERS = [{
  label: "Trimestre 1",
  start: "",
  end: ""
}, {
  label: "Trimestre 2",
  start: "",
  end: ""
}, {
  label: "Trimestre 3",
  start: "",
  end: ""
}];
const emptyData = () => ({
  classes: [],
  motifs: DEFAULT_MOTIFS,
  punitions: [],
  toilettes: [],
  warnings: [],
  // { id, studentId, studentName, className, motifId, motifLabel, date }
  maxToilettes: 0,
  // 0 = illimité ; > 0 = seuil avant avertissement
  trimesters: DEFAULT_TRIMESTERS
});

// Returns the trimester index (0/1/2) for a given ISO date string.
// If no dates are configured, everything falls in T1 (index 0).
function getTrimesterIndex(iso, trimesters) {
  const d = new Date(iso);
  for (let i = 0; i < trimesters.length; i++) {
    const t = trimesters[i];
    if (t.start && t.end) {
      const s = new Date(t.start);
      const e = new Date(t.end);
      e.setHours(23, 59, 59, 999);
      if (d >= s && d <= e) return i;
    }
  }
  return 0; // default: Trimestre 1
}

// ---------- Small UI atoms ----------
function Stamp({
  children,
  color = "var(--ink-red)"
}) {
  return /*#__PURE__*/React.createElement("span", {
    style: {
      display: "inline-block",
      border: `2px solid ${color}`,
      color,
      borderRadius: 4,
      padding: "1px 8px",
      fontFamily: "var(--font-stamp)",
      fontSize: 12,
      letterSpacing: "0.08em",
      transform: "rotate(-3deg)",
      textTransform: "uppercase",
      fontWeight: 700
    }
  }, children);
}
function ConfirmModal({
  open,
  title,
  message,
  onConfirm,
  onCancel,
  confirmLabel = "Confirmer",
  danger
}) {
  if (!open) return null;
  return /*#__PURE__*/React.createElement("div", {
    style: overlayStyle
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...cardStyle,
      maxWidth: 380
    }
  }, /*#__PURE__*/React.createElement("h3", {
    style: {
      fontFamily: "var(--font-display)",
      fontSize: 19,
      margin: "0 0 8px",
      color: "var(--ink)"
    }
  }, title), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 14.5,
      color: "var(--ink-soft)",
      margin: "0 0 18px",
      lineHeight: 1.5
    }
  }, message), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10,
      justifyContent: "flex-end"
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onCancel,
    style: btnGhost
  }, "Annuler"), /*#__PURE__*/React.createElement("button", {
    onClick: onConfirm,
    style: danger ? btnDanger : btnPrimary
  }, confirmLabel))));
}
const overlayStyle = {
  position: "fixed",
  inset: 0,
  background: "rgba(27,38,59,0.45)",
  display: "flex",
  alignItems: "flex-end",
  justifyContent: "center",
  zIndex: 100,
  padding: 0
};
const cardStyle = {
  background: "var(--paper)",
  width: "100%",
  maxWidth: 480,
  borderRadius: "18px 18px 0 0",
  padding: "22px 20px calc(20px + env(safe-area-inset-bottom))",
  boxShadow: "0 -8px 30px rgba(27,38,59,0.25)",
  borderTop: "3px solid var(--ink)"
};
const btnBase = {
  border: "none",
  borderRadius: 10,
  padding: "12px 16px",
  fontSize: 14,
  fontWeight: 600,
  cursor: "pointer",
  fontFamily: "var(--font-body)",
  minHeight: 44
};
const btnPrimary = {
  ...btnBase,
  background: "var(--ink)",
  color: "var(--paper)"
};
const btnDanger = {
  ...btnBase,
  background: "var(--ink-red)",
  color: "#fff"
};
const btnGhost = {
  ...btnBase,
  background: "transparent",
  color: "var(--ink-soft)",
  border: "1px solid var(--rule)"
};
const btnGold = {
  ...btnBase,
  background: "var(--gold)",
  color: "var(--ink)"
};

// ---------- Main App ----------
function App() {
  const [data, setData] = useState(emptyData());
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState("recap");
  const [pendingTab, setPendingTab] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [assignFor, setAssignFor] = useState(null); // {studentId, studentName, className}
  const [historyFor, setHistoryFor] = useState(null); // studentId
  const [retenueFor, setRetenueFor] = useState(null); // punition id awaiting hours
  const [deleteTarget, setDeleteTarget] = useState(null); // punition id pending delete confirm (history)
  const [toast, setToast] = useState(null);
  const [undoAction, setUndoAction] = useState(null); // {punitionId, prevStatus, prevDateResolved, label}
  const undoTimerRef = useRef(null);
  const [printReport, setPrintReport] = useState(null); // {title, rows:[student history rows]}
  const [pendingImport, setPendingImport] = useState(null); // parsed backup data awaiting confirmation
  const [importError, setImportError] = useState(null);
  const fileInputRef = useRef(null);
  const [pendingRosterImport, setPendingRosterImport] = useState(null); // parsed roster awaiting confirmation
  const [rosterImportError, setRosterImportError] = useState(null);
  const rosterFileInputRef = useRef(null);

  // ---- load / save ----
  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get(STORAGE_KEY, false);
        if (res && res.value) {
          const parsed = JSON.parse(res.value);
          setData({
            ...emptyData(),
            ...parsed,
            trimesters: parsed.trimesters || DEFAULT_TRIMESTERS
          });
        }
      } catch (e) {
        // no data yet
      }
      setLoaded(true);
    })();
  }, []);
  useEffect(() => {
    if (!loaded) return;
    window.storage.set(STORAGE_KEY, JSON.stringify(data), false).catch(() => {});
  }, [data, loaded]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => {
      setToast(null);
      setUndoAction(null);
    }, 5000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!printReport) return;
    const t = setTimeout(() => {
      window.print();
      setPrintReport(null);
    }, 150);
    return () => clearTimeout(t);
  }, [printReport]);
  const statusLabel = {
    due: "En attente",
    nonrendue: "Non rendue",
    retenue: "Retenue effectuée",
    rendu: "Rendu"
  };
  function exportReport(studentIdOrAll) {
    const students = studentIdOrAll === "all" ? allStudents : allStudents.filter(s => s.id === studentIdOrAll);
    const rows = students.map(s => ({
      student: s,
      punitions: data.punitions.filter(p => p.studentId === s.id).sort((a, b) => new Date(b.dateGiven) - new Date(a.dateGiven))
    })).filter(r => r.punitions.length > 0);
    setPrintReport({
      title: studentIdOrAll === "all" ? "Registre des punitions" : students[0]?.name || "Élève",
      rows
    });
  }
  function exportAllData() {
    const payload = {
      app: "carnet-punitions",
      version: 1,
      exportedAt: todayISO(),
      data
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const datePart = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `carnet-punitions-sauvegarde-${datePart}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setToast("Sauvegarde exportée");
  }
  function handleFileSelected(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = ""; // allow re-selecting the same file later
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        const candidate = parsed && parsed.data ? parsed.data : parsed;
        if (!candidate || !Array.isArray(candidate.classes) || !Array.isArray(candidate.punitions)) {
          setImportError("Ce fichier ne ressemble pas à une sauvegarde valide du carnet.");
          return;
        }
        setPendingImport({
          ...emptyData(),
          ...candidate
        });
      } catch (err) {
        setImportError("Impossible de lire ce fichier (format JSON invalide).");
      }
    };
    reader.readAsText(file);
  }
  function confirmImport() {
    setData(pendingImport);
    setPendingImport(null);
    setToast("Sauvegarde importée");
  }

  // ---- roster export/import (names + classes only, for sharing with the other app) ----
  function exportRoster() {
    const payload = {
      app: "roster-export",
      version: 2,
      exportedAt: todayISO(),
      classes: data.classes.map(c => ({
        id: c.id,
        name: c.name,
        students: c.students.map(s => ({
          id: s.id,
          prenom: s.prenom || "",
          nom: s.nom || "",
          sexe: s.sexe || "",
          // keep legacy name field for apps that only read it
          name: studentDisplayName(s)
        }))
      }))
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `liste-eleves-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setToast("Liste des élèves exportée");
  }
  function handleRosterFileSelected(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        const classesList = Array.isArray(parsed.classes) ? parsed.classes : null;
        if (!classesList || !classesList.every(c => typeof c.name === "string" && Array.isArray(c.students))) {
          setRosterImportError("Ce fichier ne ressemble pas à une liste d'élèves valide.");
          return;
        }
        setPendingRosterImport(classesList);
      } catch (err) {
        setRosterImportError("Impossible de lire ce fichier (format JSON invalide).");
      }
    };
    reader.readAsText(file);
  }
  function confirmRosterImport() {
    let addedClasses = 0;
    let addedStudents = 0;
    let replacedClasses = 0;
    setData(d => {
      const classes = d.classes.map(c => ({
        ...c,
        students: [...c.students]
      }));
      pendingRosterImport.forEach(incoming => {
        const incomingName = (incoming.name || "").trim();
        if (!incomingName) return;
        let target = classes.find(c => normalize(c.name) === normalize(incomingName));
        if (!target) {
          target = {
            id: incoming.id || uid(),
            name: incomingName,
            students: []
          };
          classes.push(target);
          addedClasses++;
        } else {
          replacedClasses++;
        }
        // Remplacement de la liste : on garde les identifiants des élèves déjà connus (historiques conservés)
        const previous = target.students;
        target.students = [];
        const otherIds = new Set();
        classes.forEach(c => {
          if (c !== target) c.students.forEach(st => otherIds.add(st.id));
        });
        (incoming.students || []).forEach(s => {
          // Support Formul'Éclair format {prenom, nom, sexe}, new format, and legacy {name} or plain string
          let prenom = "",
            nom = "",
            sexe = "";
          if (typeof s === "string") {
            const parts = s.trim().split(" ");
            prenom = parts[0] || "";
            nom = parts.slice(1).join(" ") || "";
          } else if (s && (s.prenom !== undefined || s.nom !== undefined)) {
            prenom = (s.prenom || "").trim();
            nom = (s.nom || "").trim();
            sexe = s.sexe || "";
          } else if (s && s.name) {
            const parts = s.name.trim().split(" ");
            prenom = parts[0] || "";
            nom = parts.slice(1).join(" ") || "";
          }
          if (!prenom && !nom) return;
          const displayName = `${prenom} ${nom}`.trim();
          const exists = target.students.some(st => normalize(studentDisplayName(st)) === normalize(displayName));
          if (!exists) {
            const prev = previous.find(st => s && s.id && st.id === s.id || normalize(studentDisplayName(st)) === normalize(displayName));
            const id = prev ? prev.id : s && s.id && !otherIds.has(s.id) ? s.id : uid();
            otherIds.add(id);
            if (prev) {
              target.students.push({
                ...prev,
                prenom,
                nom,
                sexe
              });
            } else {
              target.students.push({
                id,
                prenom,
                nom,
                sexe
              });
              addedStudents++;
            }
          }
        });
      });
      classes.forEach(c => {
        c.students.sort((a, b) => studentLastName(a).localeCompare(studentLastName(b), "fr", {
          sensitivity: "base"
        }));
      });
      return {
        ...d,
        classes
      };
    });
    setPendingRosterImport(null);
    setToast(`Import terminé : ${addedClasses} classe(s) créée(s), ${replacedClasses} liste(s) remplacée(s)`);
  }
  function markDirty() {
    setDirty(true);
  }
  function sortStudents() {
    setData(d => ({
      ...d,
      classes: d.classes.map(c => ({
        ...c,
        students: [...c.students].sort((a, b) => studentLastName(a).localeCompare(studentLastName(b), "fr", {
          sensitivity: "base"
        }))
      }))
    }));
  }
  function requestTabChange(newTab) {
    if (newTab === tab) return;
    // Always sort when leaving the Classes tab
    if (tab === "classes") sortStudents();
    if (dirty) {
      setPendingTab(newTab);
    } else {
      setTab(newTab);
    }
  }
  function confirmTabChange() {
    // Sorting already done in requestTabChange when leaving Classes tab
    setTab(pendingTab);
    setPendingTab(null);
    setDirty(false);
  }
  function cancelTabChange() {
    setPendingTab(null);
  }

  // ---- classes / students ----
  function addClass(name) {
    if (!name.trim()) return;
    setData(d => ({
      ...d,
      classes: [...d.classes, {
        id: uid(),
        name: name.trim(),
        students: []
      }]
    }));
  }
  function deleteClass(classId) {
    setData(d => ({
      ...d,
      classes: d.classes.filter(c => c.id !== classId)
    }));
  }
  function duplicateClass(classId, name) {
    const newName = (name || "").trim();
    if (!newName) return false;
    if (data.classes.some(c => normalize(c.name) === normalize(newName))) {
      setToast("Une classe porte déjà ce nom");
      return false;
    }
    setData(d => {
      const src = d.classes.find(c => c.id === classId);
      if (!src) return d;
      const copy = {
        ...src,
        id: uid(),
        name: newName,
        students: src.students.map(st => ({
          ...st,
          id: uid()
        }))
      };
      return {
        ...d,
        classes: [...d.classes, copy]
      };
    });
    setToast(`Classe « ${newName} » créée`);
    return true;
  }
  function addStudent(classId, prenom, nom, sexe) {
    if (!prenom.trim() && !nom.trim()) return;
    setData(d => ({
      ...d,
      classes: d.classes.map(c => c.id === classId ? {
        ...c,
        students: [...c.students, {
          id: uid(),
          prenom: prenom.trim(),
          nom: nom.trim(),
          sexe: sexe || ""
        }]
      } : c)
    }));
  }
  function deleteStudent(classId, studentId) {
    setData(d => ({
      ...d,
      classes: d.classes.map(c => c.id === classId ? {
        ...c,
        students: c.students.filter(s => s.id !== studentId)
      } : c)
    }));
  }
  function updateStudent(classId, studentId, patch) {
    setData(d => ({
      ...d,
      classes: d.classes.map(c => c.id === classId ? {
        ...c,
        students: c.students.map(s => s.id === studentId ? {
          ...s,
          ...patch
        } : s)
      } : c)
    }));
  }

  // ---- motifs (settings) ----
  function addMotif(label, pages, unit) {
    if (!label.trim() || !pages) return;
    setData(d => ({
      ...d,
      motifs: [...d.motifs, {
        id: uid(),
        label: label.trim(),
        pages: Number(pages),
        unit: (unit || "page").trim() || "page"
      }]
    }));
  }
  function deleteMotif(id) {
    setData(d => ({
      ...d,
      motifs: d.motifs.filter(m => m.id !== id)
    }));
  }
  function updateMotif(id, patch) {
    setData(d => ({
      ...d,
      motifs: d.motifs.map(m => m.id === id ? {
        ...m,
        ...patch
      } : m)
    }));
  }
  function updateTrimester(index, patch) {
    setData(d => ({
      ...d,
      trimesters: d.trimesters.map((t, i) => i === index ? {
        ...t,
        ...patch
      } : t)
    }));
  }

  // ---- punitions ----
  function addPunition(studentId, studentName, className, items) {
    const totalPages = items.reduce((s, it) => s + Number(it.pages), 0);
    const units = [...new Set(items.map(it => it.unit || "page"))];
    const unit = units.length === 1 ? units[0] : null; // null = unités mixtes
    const p = {
      id: uid(),
      studentId,
      studentName,
      className,
      items,
      // [{label, pages, unit}]
      totalPages,
      unit,
      dateGiven: todayISO(),
      status: "due",
      // due | nonrendue | retenue | rendu
      dateResolved: null,
      heuresRetenue: 0
    };
    setData(d => ({
      ...d,
      punitions: [p, ...d.punitions]
    }));
    markDirty();
    setToast(`Punition ajoutée à ${studentName}`);
  }
  function setStatus(punitionId, status, heuresRetenue = 0) {
    setData(d => ({
      ...d,
      punitions: d.punitions.map(p => p.id === punitionId ? {
        ...p,
        status,
        dateResolved: status === "retenue" || status === "rendu" ? todayISO() : p.dateResolved,
        heuresRetenue: status === "retenue" ? heuresRetenue : p.heuresRetenue
      } : p)
    }));
  }
  function markAsRendu(punitionId) {
    const prev = data.punitions.find(p => p.id === punitionId);
    if (!prev) return;
    setStatus(punitionId, "rendu");
    setUndoAction({
      punitionId,
      prevStatus: prev.status,
      prevDateResolved: prev.dateResolved,
      label: prev.studentName
    });
    setToast(`Rendu pour ${prev.studentName}`);
  }
  function markAsNonRendue(punitionId) {
    const prev = data.punitions.find(p => p.id === punitionId);
    if (!prev) return;
    setStatus(punitionId, "nonrendue");
    setUndoAction({
      punitionId,
      prevStatus: prev.status,
      prevDateResolved: prev.dateResolved,
      label: prev.studentName
    });
    setToast(`Non rendue pour ${prev.studentName}`);
  }
  function undoRendu() {
    if (!undoAction) return;
    setData(d => ({
      ...d,
      punitions: d.punitions.map(p => p.id === undoAction.punitionId ? {
        ...p,
        status: undoAction.prevStatus,
        dateResolved: undoAction.prevDateResolved
      } : p)
    }));
    setToast(null);
    setUndoAction(null);
  }
  function deletePunition(punitionId) {
    setData(d => ({
      ...d,
      punitions: d.punitions.filter(p => p.id !== punitionId)
    }));
    markDirty();
    setToast("Punition supprimée");
  }

  // ---- toilettes ----
  function addToilette(studentId, studentName, className) {
    const entry = {
      id: uid(),
      studentId,
      studentName,
      className,
      date: todayISO()
    };
    setData(d => {
      const newToilettes = [entry, ...(d.toilettes || [])];
      const count = newToilettes.filter(t => t.studentId === studentId).length;
      const max = d.maxToilettes || 0;
      if (max > 0 && count >= max) {
        setToast(`🚻 ${studentName} — ⚠ Seuil atteint ! (${count} passages)`);
      } else {
        setToast(`🚻 ${studentName}`);
      }
      return {
        ...d,
        toilettes: newToilettes
      };
    });
  }
  function deleteToilette(id) {
    setData(d => ({
      ...d,
      toilettes: (d.toilettes || []).filter(t => t.id !== id)
    }));
    setToast("Passage supprimé");
  }

  // ---- avertissements ----
  function addWarning(studentId, studentName, className, motifId, motifLabel) {
    const entry = {
      id: uid(),
      studentId,
      studentName,
      className,
      motifId,
      motifLabel,
      date: todayISO()
    };
    setData(d => ({
      ...d,
      warnings: [entry, ...(d.warnings || [])]
    }));
    markDirty();
    setToast(`⚠ Avertissement noté pour ${studentName}`);
  }
  function deleteWarning(id) {
    setData(d => ({
      ...d,
      warnings: (d.warnings || []).filter(w => w.id !== id)
    }));
    markDirty();
    setToast("Avertissement supprimé");
  }

  // ---- derived ----
  const allStudents = data.classes.flatMap(c => c.students.map(s => ({
    ...s,
    name: studentDisplayName(s),
    // computed for backward compat
    className: c.name,
    classId: c.id
  })));
  const outstanding = data.punitions.filter(p => p.status === "due" || p.status === "nonrendue");
  return /*#__PURE__*/React.createElement("div", {
    style: {
      "--app": 1
    },
    className: "capp"
  }, /*#__PURE__*/React.createElement("style", null, CSS), /*#__PURE__*/React.createElement("header", {
    className: "topbar"
  }, /*#__PURE__*/React.createElement("div", {
    className: "topbar-inner"
  }, /*#__PURE__*/React.createElement("div", {
    className: "brand"
  }, /*#__PURE__*/React.createElement("span", {
    className: "brand-mark"
  }, "✎"), /*#__PURE__*/React.createElement("span", null, "Carnet de punitions")))), /*#__PURE__*/React.createElement("main", {
    className: "content"
  }, tab === "recap" && /*#__PURE__*/React.createElement(RecapTab, {
    outstanding: outstanding,
    onNonRendue: id => markAsNonRendue(id),
    onRetenue: id => setRetenueFor(id),
    onRendu: id => markAsRendu(id)
  }), tab === "classes" && /*#__PURE__*/React.createElement(ClassesTab, {
    data: data,
    onAddClass: addClass,
    onDuplicateClass: duplicateClass,
    onDeleteClass: deleteClass,
    onAddStudent: addStudent,
    onDeleteStudent: deleteStudent,
    onUpdateStudent: updateStudent,
    onPickStudent: (s, className) => setAssignFor({
      studentId: s.id,
      studentName: s.name,
      className
    }),
    onToilette: (s, className) => addToilette(s.id, s.name, className)
  }), tab === "historique" && /*#__PURE__*/React.createElement(HistoriqueTab, {
    allStudents: allStudents,
    punitions: data.punitions,
    toilettes: data.toilettes || [],
    warnings: data.warnings || [],
    trimesters: data.trimesters || DEFAULT_TRIMESTERS,
    onOpen: id => setHistoryFor(id),
    onExportAll: () => exportReport("all"),
    onDeleteToilette: deleteToilette
  }), tab === "parametres" && /*#__PURE__*/React.createElement(ParametresTab, {
    motifs: data.motifs,
    onAdd: addMotif,
    onDelete: deleteMotif,
    onUpdate: updateMotif,
    trimesters: data.trimesters || DEFAULT_TRIMESTERS,
    onUpdateTrimester: updateTrimester,
    maxToilettes: data.maxToilettes || 0,
    onUpdateMaxToilettes: v => setData(d => ({
      ...d,
      maxToilettes: v
    })),
    onExportData: exportAllData,
    onImportClick: () => fileInputRef.current && fileInputRef.current.click(),
    onExportRoster: exportRoster,
    onImportRosterClick: () => rosterFileInputRef.current && rosterFileInputRef.current.click()
  })), /*#__PURE__*/React.createElement("input", {
    ref: fileInputRef,
    type: "file",
    accept: "application/json,.json",
    style: {
      display: "none"
    },
    onChange: handleFileSelected
  }), /*#__PURE__*/React.createElement("input", {
    ref: rosterFileInputRef,
    type: "file",
    accept: "application/json,.json",
    style: {
      display: "none"
    },
    onChange: handleRosterFileSelected
  }), /*#__PURE__*/React.createElement("nav", {
    className: "tabbar"
  }, [["recap", "À rendre", "📋"], ["classes", "Classes", "🏫"], ["historique", "Historique", "🕘"], ["parametres", "Réglages", "⚙️"]].map(([key, label, icon]) => /*#__PURE__*/React.createElement("button", {
    key: key,
    className: "tabbtn" + (tab === key ? " active" : ""),
    onClick: () => requestTabChange(key)
  }, /*#__PURE__*/React.createElement("span", {
    className: "tabicon"
  }, icon), /*#__PURE__*/React.createElement("span", null, label)))), assignFor && /*#__PURE__*/React.createElement(AssignModal, {
    info: assignFor,
    motifs: data.motifs,
    studentWarnings: (data.warnings || []).filter(w => w.studentId === assignFor.studentId),
    onClose: () => setAssignFor(null),
    onSaveWarning: (motifId, motifLabel) => {
      addWarning(assignFor.studentId, assignFor.studentName, assignFor.className, motifId, motifLabel);
      setAssignFor(null);
    },
    onSave: items => {
      addPunition(assignFor.studentId, assignFor.studentName, assignFor.className, items);
      setAssignFor(null);
    }
  }), retenueFor && /*#__PURE__*/React.createElement(RetenueModal, {
    onCancel: () => setRetenueFor(null),
    onConfirm: h => {
      setStatus(retenueFor, "retenue", h);
      setRetenueFor(null);
    }
  }), historyFor && /*#__PURE__*/React.createElement(StudentHistoryModal, {
    student: allStudents.find(s => s.id === historyFor),
    punitions: data.punitions.filter(p => p.studentId === historyFor),
    toilettes: (data.toilettes || []).filter(t => t.studentId === historyFor),
    warnings: (data.warnings || []).filter(w => w.studentId === historyFor),
    onClose: () => setHistoryFor(null),
    onAskDelete: pid => setDeleteTarget(pid),
    onExport: () => exportReport(historyFor),
    onDeleteToilette: deleteToilette,
    onDeleteWarning: deleteWarning
  }), /*#__PURE__*/React.createElement(ConfirmModal, {
    open: !!deleteTarget,
    title: "Supprimer cette punition ?",
    message: "Cette punition a été donnée par erreur ? Cette action est définitive.",
    confirmLabel: "Supprimer",
    danger: true,
    onCancel: () => setDeleteTarget(null),
    onConfirm: () => {
      deletePunition(deleteTarget);
      setDeleteTarget(null);
    }
  }), /*#__PURE__*/React.createElement(ConfirmModal, {
    open: !!pendingTab,
    title: "Modification enregistrée",
    message: "Une punition vient d'être ajoutée ou supprimée. Confirmer pour changer d'onglet ?",
    confirmLabel: "Changer d'onglet",
    onCancel: cancelTabChange,
    onConfirm: confirmTabChange
  }), /*#__PURE__*/React.createElement(ConfirmModal, {
    open: !!pendingImport,
    title: "Remplacer les données actuelles ?",
    message: "L'import d'une sauvegarde remplace toutes les classes, élèves et punitions actuellement enregistrés sur cet appareil. Cette action est définitive.",
    confirmLabel: "Importer et remplacer",
    danger: true,
    onCancel: () => setPendingImport(null),
    onConfirm: confirmImport
  }), /*#__PURE__*/React.createElement(ConfirmModal, {
    open: !!importError,
    title: "Import impossible",
    message: importError || "",
    confirmLabel: "OK",
    onCancel: () => setImportError(null),
    onConfirm: () => setImportError(null)
  }), /*#__PURE__*/React.createElement(ConfirmModal, {
    open: !!pendingRosterImport,
    title: "Importer et remplacer les listes ?",
    message: "Une classe du fichier qui porte le même nom qu'une classe existante REMPLACE sa liste d'élèves (les élèves déjà connus gardent leur historique ; les historiques ne sont jamais supprimés). Les nouvelles classes sont créées.",
    confirmLabel: "Importer",
    onCancel: () => setPendingRosterImport(null),
    onConfirm: confirmRosterImport
  }), /*#__PURE__*/React.createElement(ConfirmModal, {
    open: !!rosterImportError,
    title: "Import impossible",
    message: rosterImportError || "",
    confirmLabel: "OK",
    onCancel: () => setRosterImportError(null),
    onConfirm: () => setRosterImportError(null)
  }), toast && /*#__PURE__*/React.createElement("div", {
    className: "toast"
  }, /*#__PURE__*/React.createElement("span", null, toast), undoAction && /*#__PURE__*/React.createElement("button", {
    className: "toast-undo",
    onClick: undoRendu
  }, "Annuler")), printReport && /*#__PURE__*/React.createElement("div", {
    className: "print-report"
  }, /*#__PURE__*/React.createElement("h1", null, printReport.title), /*#__PURE__*/React.createElement("p", {
    className: "print-date"
  }, "Édité le ", fmtDate(todayISO())), printReport.rows.length === 0 && /*#__PURE__*/React.createElement("p", null, "Aucune punition enregistrée."), printReport.rows.map(({
    student,
    punitions
  }) => /*#__PURE__*/React.createElement("div", {
    key: student.id,
    className: "print-student"
  }, /*#__PURE__*/React.createElement("h2", null, studentDisplayNameReversed(student), " ", /*#__PURE__*/React.createElement("span", {
    className: "print-class"
  }, "— ", student.className)), /*#__PURE__*/React.createElement("table", null, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "Date"), /*#__PURE__*/React.createElement("th", null, "Motif(s)"), /*#__PURE__*/React.createElement("th", null, "Quantité"), /*#__PURE__*/React.createElement("th", null, "Statut"))), /*#__PURE__*/React.createElement("tbody", null, punitions.map(p => /*#__PURE__*/React.createElement("tr", {
    key: p.id
  }, /*#__PURE__*/React.createElement("td", null, fmtDate(p.dateGiven)), /*#__PURE__*/React.createElement("td", null, p.items.map(i => i.label).join(", ")), /*#__PURE__*/React.createElement("td", null, p.totalPages, " ", p.unit ? pluralize(p.unit, p.totalPages) : ""), /*#__PURE__*/React.createElement("td", null, statusLabel[p.status], p.status === "retenue" && p.heuresRetenue ? ` (${p.heuresRetenue}h)` : "")))))))));
}

// ---------- Recap Tab ----------
function RecapTab({
  outstanding,
  onNonRendue,
  onRetenue,
  onRendu
}) {
  const [expanded, setExpanded] = React.useState({});
  function toggle(className) {
    setExpanded(e => ({
      ...e,
      [className]: !e[className]
    }));
  }
  if (outstanding.length === 0) {
    return /*#__PURE__*/React.createElement("div", {
      className: "empty"
    }, /*#__PURE__*/React.createElement("div", {
      className: "empty-mark"
    }, "✓"), /*#__PURE__*/React.createElement("h2", null, "Cahier propre"), /*#__PURE__*/React.createElement("p", null, "Aucun élève ne vous doit de punition pour le moment."));
  }

  // Group by class, sorted alphabetically
  const byClass = {};
  [...outstanding].sort((a, b) => {
    const c = a.className.localeCompare(b.className, "fr");
    if (c !== 0) return c;
    return a.studentName.localeCompare(b.studentName, "fr");
  }).forEach(p => {
    if (!byClass[p.className]) byClass[p.className] = [];
    byClass[p.className].push(p);
  });
  return /*#__PURE__*/React.createElement("div", {
    className: "list"
  }, /*#__PURE__*/React.createElement("h1", {
    className: "page-title"
  }, "À rendre"), /*#__PURE__*/React.createElement("p", {
    className: "page-sub"
  }, outstanding.length, " punition", outstanding.length > 1 ? "s" : "", " en attente"), Object.entries(byClass).map(([className, punitions]) => {
    const isOpen = !!expanded[className];
    const hasOverdue = punitions.some(p => p.status === "nonrendue");
    return /*#__PURE__*/React.createElement("div", {
      key: className,
      className: "class-card"
    }, /*#__PURE__*/React.createElement("button", {
      className: "class-head-toggle",
      onClick: () => toggle(className)
    }, /*#__PURE__*/React.createElement("span", {
      className: "class-head-title"
    }, /*#__PURE__*/React.createElement("span", {
      className: "chevron"
    }, isOpen ? "▾" : "▸"), /*#__PURE__*/React.createElement("h3", null, className)), /*#__PURE__*/React.createElement("span", {
      className: "class-count"
    }, punitions.length, " punition", punitions.length > 1 ? "s" : "", hasOverdue && /*#__PURE__*/React.createElement("span", {
      style: {
        color: "var(--ink-red)",
        marginLeft: 6
      }
    }, "⚠"))), isOpen && /*#__PURE__*/React.createElement("div", {
      className: "class-body",
      style: {
        padding: "0 10px 10px"
      }
    }, punitions.map(p => /*#__PURE__*/React.createElement("div", {
      key: p.id,
      className: "punition-row" + (p.status === "nonrendue" ? " overdue" : "")
    }, /*#__PURE__*/React.createElement("div", {
      className: "punition-main"
    }, /*#__PURE__*/React.createElement("div", {
      className: p.status === "nonrendue" ? "p-name overdue-name" : "p-name"
    }, reverseName(p.studentName)), /*#__PURE__*/React.createElement("div", {
      className: p.status === "nonrendue" ? "p-meta overdue-meta" : "p-meta"
    }, p.items.map(it => it.label).join(", ")), /*#__PURE__*/React.createElement("div", {
      className: p.status === "nonrendue" ? "p-pages overdue-pages" : "p-pages"
    }, p.totalPages, " ", p.unit ? pluralize(p.unit, p.totalPages) : "(unités mixtes)", p.status === "nonrendue" && /*#__PURE__*/React.createElement(Stamp, null, "Non rendue"))), /*#__PURE__*/React.createElement("div", {
      className: "punition-actions"
    }, /*#__PURE__*/React.createElement("button", {
      className: "act act-warn",
      onClick: () => onNonRendue(p.id)
    }, "Non rendue"), /*#__PURE__*/React.createElement("button", {
      className: "act act-gold",
      onClick: () => onRetenue(p.id)
    }, "Retenue"), /*#__PURE__*/React.createElement("button", {
      className: "act act-ok",
      onClick: () => onRendu(p.id)
    }, "Rendu"))))));
  }));
}

// ---------- Classes Tab ----------
function ClassesTab({
  data,
  onDuplicateClass,
  onAddClass,
  onDeleteClass,
  onAddStudent,
  onDeleteStudent,
  onUpdateStudent,
  onPickStudent,
  onToilette
}) {
  const [newClass, setNewClass] = useState("");
  const [dupFor, setDupFor] = useState(null);
  const [dupName, setDupName] = useState("");
  const [newStudent, setNewStudent] = useState({}); // {classId: {prenom, nom, sexe}}
  const [confirmClassDelete, setConfirmClassDelete] = useState(null);
  const [confirmStudentDelete, setConfirmStudentDelete] = useState(null);
  const [expanded, setExpanded] = useState({});
  const [editingStudent, setEditingStudent] = useState(null); // studentId
  const [editDraft, setEditDraft] = useState({
    prenom: "",
    nom: "",
    sexe: ""
  });
  function toggle(classId) {
    setExpanded(e => ({
      ...e,
      [classId]: !e[classId]
    }));
  }
  function ns(classId) {
    return newStudent[classId] || {
      prenom: "",
      nom: "",
      sexe: ""
    };
  }
  function setNS(classId, patch) {
    setNewStudent(n => ({
      ...n,
      [classId]: {
        ...ns(classId),
        ...patch
      }
    }));
  }
  function startEdit(s) {
    setEditingStudent(s.id);
    setEditDraft({
      prenom: s.prenom || "",
      nom: s.nom || "",
      sexe: s.sexe || ""
    });
  }
  function cancelEdit() {
    setEditingStudent(null);
  }
  function saveEdit(classId, studentId) {
    onUpdateStudent(classId, studentId, {
      prenom: editDraft.prenom.trim(),
      nom: editDraft.nom.trim(),
      sexe: editDraft.sexe
    });
    setEditingStudent(null);
  }
  return /*#__PURE__*/React.createElement("div", {
    className: "list"
  }, /*#__PURE__*/React.createElement("h1", {
    className: "page-title"
  }, "Classes"), /*#__PURE__*/React.createElement("div", {
    className: "inline-form"
  }, /*#__PURE__*/React.createElement("input", {
    placeholder: "Nom de la classe (ex: 4°B)",
    value: newClass,
    onChange: e => setNewClass(e.target.value),
    className: "input"
  }), /*#__PURE__*/React.createElement("button", {
    className: "act act-ok",
    onClick: () => {
      onAddClass(newClass);
      setNewClass("");
    }
  }, "+ Classe")), data.classes.length === 0 && /*#__PURE__*/React.createElement("p", {
    className: "page-sub"
  }, "Créez votre première classe ci-dessus."), data.classes.map(c => {
    const isOpen = !!expanded[c.id];
    return /*#__PURE__*/React.createElement("div", {
      key: c.id,
      className: "class-card"
    }, /*#__PURE__*/React.createElement("button", {
      className: "class-head-toggle",
      onClick: () => toggle(c.id)
    }, /*#__PURE__*/React.createElement("span", {
      className: "class-head-title"
    }, /*#__PURE__*/React.createElement("span", {
      className: "chevron"
    }, isOpen ? "▾" : "▸"), /*#__PURE__*/React.createElement("h3", null, c.name)), /*#__PURE__*/React.createElement("span", {
      className: "class-count"
    }, c.students.length, " élève", c.students.length > 1 ? "s" : "")), isOpen && /*#__PURE__*/React.createElement("div", {
      className: "class-body"
    }, /*#__PURE__*/React.createElement("div", {
      className: "class-body-actions"
    }, /*#__PURE__*/React.createElement("button", {
      className: "link-action",
      onClick: () => {
        setDupFor(dupFor === c.id ? null : c.id);
        setDupName(c.name + " (copie)");
      }
    }, "Dupliquer la classe"), /*#__PURE__*/React.createElement("button", {
      className: "link-danger",
      onClick: () => setConfirmClassDelete(c.id)
    }, "Supprimer la classe")), dupFor === c.id && /*#__PURE__*/React.createElement("div", {
      className: "student-edit-form"
    }, /*#__PURE__*/React.createElement("p", {
      className: "page-sub",
      style: {
        margin: "0 0 8px"
      }
    }, "Copie la liste d'élèves sous un autre nom (ex : « 4°B SNT »). L'historique n'est pas copié."), /*#__PURE__*/React.createElement("div", {
      className: "student-add-row2"
    }, /*#__PURE__*/React.createElement("input", {
      className: "input",
      value: dupName,
      onChange: e => setDupName(e.target.value)
    }), /*#__PURE__*/React.createElement("button", {
      className: "act act-ok",
      onClick: () => {
        if (onDuplicateClass(c.id, dupName)) setDupFor(null);
      }
    }, "Dupliquer"), /*#__PURE__*/React.createElement("button", {
      className: "act act-warn",
      onClick: () => setDupFor(null)
    }, "Annuler"))), c.students.map(s => {
      const displayName = studentDisplayName(s);
      const listName = studentDisplayNameReversed(s);
      const isEditing = editingStudent === s.id;
      if (isEditing) {
        return /*#__PURE__*/React.createElement("div", {
          key: s.id,
          className: "student-edit-form"
        }, /*#__PURE__*/React.createElement("div", {
          className: "student-add-row1"
        }, /*#__PURE__*/React.createElement("input", {
          className: "input",
          placeholder: "Prénom",
          value: editDraft.prenom,
          onChange: e => setEditDraft(d => ({
            ...d,
            prenom: e.target.value
          }))
        }), /*#__PURE__*/React.createElement("select", {
          className: "input sexe-select",
          value: editDraft.sexe,
          onChange: e => setEditDraft(d => ({
            ...d,
            sexe: e.target.value
          }))
        }, /*#__PURE__*/React.createElement("option", {
          value: ""
        }, "—"), /*#__PURE__*/React.createElement("option", {
          value: "M"
        }, "M"), /*#__PURE__*/React.createElement("option", {
          value: "F"
        }, "F"))), /*#__PURE__*/React.createElement("div", {
          className: "student-add-row2"
        }, /*#__PURE__*/React.createElement("input", {
          className: "input",
          placeholder: "Nom",
          value: editDraft.nom,
          onChange: e => setEditDraft(d => ({
            ...d,
            nom: e.target.value
          }))
        }), /*#__PURE__*/React.createElement("button", {
          className: "act act-ok",
          onClick: () => saveEdit(c.id, s.id)
        }, "✓ OK"), /*#__PURE__*/React.createElement("button", {
          className: "act act-warn",
          onClick: cancelEdit
        }, "Annuler")));
      }
      return /*#__PURE__*/React.createElement("div", {
        key: s.id,
        className: "student-row"
      }, /*#__PURE__*/React.createElement("button", {
        className: "student-name",
        onClick: () => onPickStudent({
          ...s,
          name: displayName
        }, c.name)
      }, listName, s.sexe && /*#__PURE__*/React.createElement("span", {
        className: "sexe-badge"
      }, s.sexe)), /*#__PURE__*/React.createElement("button", {
        className: "toilette-btn",
        onClick: () => onToilette({
          ...s,
          name: displayName
        }, c.name)
      }, "🚻"), /*#__PURE__*/React.createElement("button", {
        className: "icon-btn",
        onClick: () => startEdit(s)
      }, "✎"), /*#__PURE__*/React.createElement("button", {
        className: "icon-btn",
        onClick: () => setConfirmStudentDelete({
          classId: c.id,
          studentId: s.id,
          name: displayName
        })
      }, "✕"));
    }), /*#__PURE__*/React.createElement("div", {
      className: "student-add-form"
    }, /*#__PURE__*/React.createElement("div", {
      className: "student-add-row1"
    }, /*#__PURE__*/React.createElement("input", {
      className: "input",
      placeholder: "Prénom",
      value: ns(c.id).prenom,
      onChange: e => setNS(c.id, {
        prenom: e.target.value
      })
    }), /*#__PURE__*/React.createElement("select", {
      className: "input sexe-select",
      value: ns(c.id).sexe,
      onChange: e => setNS(c.id, {
        sexe: e.target.value
      })
    }, /*#__PURE__*/React.createElement("option", {
      value: ""
    }, "—"), /*#__PURE__*/React.createElement("option", {
      value: "M"
    }, "M"), /*#__PURE__*/React.createElement("option", {
      value: "F"
    }, "F"))), /*#__PURE__*/React.createElement("div", {
      className: "student-add-row2"
    }, /*#__PURE__*/React.createElement("input", {
      className: "input",
      placeholder: "Nom",
      value: ns(c.id).nom,
      onChange: e => setNS(c.id, {
        nom: e.target.value
      })
    }), /*#__PURE__*/React.createElement("button", {
      className: "act act-ok",
      onClick: () => {
        const {
          prenom,
          nom,
          sexe
        } = ns(c.id);
        onAddStudent(c.id, prenom, nom, sexe);
        setNewStudent(n => ({
          ...n,
          [c.id]: {
            prenom: "",
            nom: "",
            sexe: ""
          }
        }));
      }
    }, "+ Élève")))));
  }), /*#__PURE__*/React.createElement(ConfirmModal, {
    open: !!confirmClassDelete,
    title: "Supprimer la classe ?",
    message: "Tous les élèves de cette classe seront retirés (l'historique des punitions déjà données est conservé).",
    confirmLabel: "Supprimer",
    danger: true,
    onCancel: () => setConfirmClassDelete(null),
    onConfirm: () => {
      onDeleteClass(confirmClassDelete);
      setConfirmClassDelete(null);
    }
  }), /*#__PURE__*/React.createElement(ConfirmModal, {
    open: !!confirmStudentDelete,
    title: "Retirer cet élève ?",
    message: confirmStudentDelete ? `${confirmStudentDelete.name} sera retiré de la classe.` : "",
    confirmLabel: "Retirer",
    danger: true,
    onCancel: () => setConfirmStudentDelete(null),
    onConfirm: () => {
      onDeleteStudent(confirmStudentDelete.classId, confirmStudentDelete.studentId);
      setConfirmStudentDelete(null);
    }
  }));
}

// ---------- Assign punition modal ----------
function AssignModal({
  info,
  motifs,
  studentWarnings,
  onClose,
  onSave,
  onSaveWarning
}) {
  const [items, setItems] = useState([]);
  const [customLabel, setCustomLabel] = useState("");
  const [customPages, setCustomPages] = useState("");
  const [customUnit, setCustomUnit] = useState("");

  // Motifs with warnings configured
  const warningMotifs = motifs.filter(m => m.maxWarnings > 0);
  const punitionMotifs = motifs.filter(m => !m.maxWarnings || m.maxWarnings === 0);
  function toggleMotif(m) {
    setItems(it => {
      const exists = it.find(x => x.label === m.label);
      if (exists) return it.filter(x => x.label !== m.label);
      return [...it, {
        label: m.label,
        pages: m.pages,
        unit: m.unit || "page"
      }];
    });
  }
  function addCustom() {
    if (!customLabel.trim() || !customPages) return;
    setItems(it => [...it, {
      label: customLabel.trim(),
      pages: Number(customPages),
      unit: (customUnit || "page").trim() || "page"
    }]);
    setCustomLabel("");
    setCustomPages("");
    setCustomUnit("");
  }
  // Count existing warnings per motif for this student
  function warningCount(motifId) {
    return (studentWarnings || []).filter(w => w.motifId === motifId).length;
  }
  const total = items.reduce((s, i) => s + Number(i.pages), 0);
  const itemUnits = [...new Set(items.map(i => i.unit || "page"))];
  const totalLabel = itemUnits.length === 1 ? `${total} ${pluralize(itemUnits[0], total)}` : `${total} (unités mixtes)`;
  return /*#__PURE__*/React.createElement("div", {
    style: overlayStyle
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...cardStyle,
      maxHeight: "90vh",
      overflowY: "auto"
    }
  }, /*#__PURE__*/React.createElement("h3", {
    style: {
      fontFamily: "var(--font-display)",
      fontSize: 20,
      margin: "0 0 2px",
      color: "var(--ink)"
    }
  }, info.studentName), /*#__PURE__*/React.createElement("p", {
    style: {
      color: "var(--ink-soft)",
      fontSize: 13,
      margin: "0 0 14px"
    }
  }, info.className, " · nouvelle sanction"), warningMotifs.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    className: "section-label"
  }, "⚠ Avec avertissements"), /*#__PURE__*/React.createElement("div", {
    className: "motif-grid"
  }, warningMotifs.map(m => {
    const count = warningCount(m.id);
    const remaining = m.maxWarnings - count;
    const hasWarningsLeft = remaining > 0;
    return /*#__PURE__*/React.createElement(React.Fragment, {
      key: m.id
    }, /*#__PURE__*/React.createElement("button", {
      className: "motif-chip warning-chip",
      onClick: () => onSaveWarning(m.id, m.label),
      title: hasWarningsLeft ? `Ajouter un avertissement (${count}/${m.maxWarnings} utilisés)` : `Avertissements épuisés`
    }, "⚠ ", m.label, /*#__PURE__*/React.createElement("span", {
      className: "chip-pages" + (!hasWarningsLeft ? " chip-exhausted" : "")
    }, count, "/", m.maxWarnings)), /*#__PURE__*/React.createElement("button", {
      className: "motif-chip" + (items.find(x => x.label === m.label) ? " selected" : ""),
      onClick: () => toggleMotif(m)
    }, "📄 ", m.label, /*#__PURE__*/React.createElement("span", {
      className: "chip-pages"
    }, m.pages, " ", m.unit || "page")));
  }))), punitionMotifs.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, warningMotifs.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "section-label",
    style: {
      marginTop: 10
    }
  }, "📄 Punitions directes"), /*#__PURE__*/React.createElement("div", {
    className: "motif-grid"
  }, punitionMotifs.map(m => {
    const sel = items.find(x => x.label === m.label);
    return /*#__PURE__*/React.createElement("button", {
      key: m.id,
      className: "motif-chip" + (sel ? " selected" : ""),
      onClick: () => toggleMotif(m)
    }, m.label, /*#__PURE__*/React.createElement("span", {
      className: "chip-pages"
    }, m.pages, " ", m.unit || "page"));
  }))), /*#__PURE__*/React.createElement("div", {
    className: "custom-row"
  }, /*#__PURE__*/React.createElement("input", {
    className: "input",
    placeholder: "Autre motif",
    value: customLabel,
    onChange: e => setCustomLabel(e.target.value)
  }), /*#__PURE__*/React.createElement("input", {
    className: "input small",
    type: "number",
    min: "1",
    placeholder: "Qté",
    value: customPages,
    onChange: e => setCustomPages(e.target.value)
  }), /*#__PURE__*/React.createElement("input", {
    className: "input small",
    placeholder: "Unité (page…)",
    value: customUnit,
    onChange: e => setCustomUnit(e.target.value)
  }), /*#__PURE__*/React.createElement("button", {
    className: "act act-gold",
    onClick: addCustom
  }, "Ajouter")), items.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "selected-summary"
  }, "Total : ", /*#__PURE__*/React.createElement("strong", null, totalLabel), " — ", items.map(i => i.label).join(", ")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10,
      justifyContent: "flex-end",
      marginTop: 18
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onClose,
    style: btnGhost
  }, "Annuler"), /*#__PURE__*/React.createElement("button", {
    onClick: () => items.length && onSave(items),
    style: {
      ...btnPrimary,
      opacity: items.length ? 1 : 0.4
    },
    disabled: !items.length
  }, "Enregistrer la punition"))));
}

// ---------- Retenue hours modal ----------
function RetenueModal({
  onCancel,
  onConfirm
}) {
  const [hours, setHours] = useState("1");
  return /*#__PURE__*/React.createElement("div", {
    style: overlayStyle
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...cardStyle,
      maxWidth: 380
    }
  }, /*#__PURE__*/React.createElement("h3", {
    style: {
      fontFamily: "var(--font-display)",
      fontSize: 19,
      margin: "0 0 10px",
      color: "var(--ink)"
    }
  }, "Retenue effectuée"), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 14,
      color: "var(--ink-soft)",
      margin: "0 0 12px"
    }
  }, "Combien d'heures de retenue ont été données ?"), /*#__PURE__*/React.createElement("input", {
    className: "input",
    type: "number",
    step: "0.5",
    min: "0",
    value: hours,
    onChange: e => setHours(e.target.value),
    style: {
      width: "100%",
      marginBottom: 18
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10,
      justifyContent: "flex-end"
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onCancel,
    style: btnGhost
  }, "Annuler"), /*#__PURE__*/React.createElement("button", {
    onClick: () => onConfirm(Number(hours) || 0),
    style: btnPrimary
  }, "Valider"))));
}

// ---------- Historique Tab ----------
function HistoriqueTab({
  allStudents,
  punitions,
  toilettes,
  warnings,
  trimesters,
  onOpen,
  onExportAll,
  onDeleteToilette
}) {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState({});
  const ts = trimesters || DEFAULT_TRIMESTERS;
  function toggle(className) {
    setExpanded(e => ({
      ...e,
      [className]: !e[className]
    }));
  }
  const byStudent = allStudents.map(s => {
    const ps = punitions.filter(p => p.studentId === s.id);
    const heures = ps.reduce((sum, p) => sum + (p.heuresRetenue || 0), 0);
    const tc = (toilettes || []).filter(t => t.studentId === s.id).length;
    const wc = (warnings || []).filter(w => w.studentId === s.id).length;
    const byTrimester = [0, 0, 0];
    ps.forEach(p => {
      byTrimester[getTrimesterIndex(p.dateGiven, ts)]++;
    });
    return {
      ...s,
      count: ps.length,
      heures,
      toiletteCount: tc,
      warningCount: wc,
      byTrimester
    };
  }).filter(s => s.count > 0 || s.toiletteCount > 0 || s.warningCount > 0).sort((a, b) => {
    const c = a.className.localeCompare(b.className, "fr");
    if (c !== 0) return c;
    return studentLastName(a).localeCompare(studentLastName(b), "fr");
  });
  const byClass = {};
  byStudent.forEach(s => {
    if (!byClass[s.className]) byClass[s.className] = [];
    byClass[s.className].push(s);
  });
  const isSearching = query.trim().length > 0;
  const filtered = isSearching ? byStudent.filter(s => normalize(s.name).includes(normalize(query))) : null;
  if (byStudent.length === 0) {
    return /*#__PURE__*/React.createElement("div", {
      className: "empty"
    }, /*#__PURE__*/React.createElement("div", {
      className: "empty-mark"
    }, "🕘"), /*#__PURE__*/React.createElement("h2", null, "Pas encore d'historique"), /*#__PURE__*/React.createElement("p", null, "Les punitions données et les passages aux toilettes apparaîtront ici."));
  }
  function StudentRow({
    s
  }) {
    return /*#__PURE__*/React.createElement("button", {
      className: "history-row",
      style: {
        margin: "6px 0",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: 4
      },
      onClick: () => onOpen(s.id)
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        justifyContent: "space-between",
        width: "100%",
        alignItems: "center"
      }
    }, /*#__PURE__*/React.createElement("div", {
      className: "p-name"
    }, studentDisplayNameReversed(s)), /*#__PURE__*/React.createElement("div", {
      className: "history-stats"
    }, s.warningCount > 0 && /*#__PURE__*/React.createElement("span", null, "⚠ ", s.warningCount), s.count > 0 && /*#__PURE__*/React.createElement("span", null, s.count, " pun."), s.toiletteCount > 0 && /*#__PURE__*/React.createElement("span", null, "🚻 ", s.toiletteCount))), s.count > 0 && /*#__PURE__*/React.createElement("div", {
      className: "trimester-stats"
    }, ts.map((t, i) => /*#__PURE__*/React.createElement("span", {
      key: i,
      className: "trimester-badge"
    }, t.label.replace("Trimestre ", "T"), " : ", s.byTrimester[i]))));
  }
  return /*#__PURE__*/React.createElement("div", {
    className: "list"
  }, /*#__PURE__*/React.createElement("div", {
    className: "hist-head"
  }, /*#__PURE__*/React.createElement("h1", {
    className: "page-title",
    style: {
      margin: 0
    }
  }, "Historique"), /*#__PURE__*/React.createElement("button", {
    className: "act act-gold export-btn",
    onClick: onExportAll
  }, "⇩ Exporter en PDF")), /*#__PURE__*/React.createElement("input", {
    className: "input search-input",
    placeholder: "Rechercher un élève…",
    value: query,
    onChange: e => setQuery(e.target.value)
  }), isSearching ? /*#__PURE__*/React.createElement(React.Fragment, null, filtered.length === 0 && /*#__PURE__*/React.createElement("p", {
    className: "page-sub"
  }, "Aucun élève ne correspond à « ", query, " »."), filtered.map(s => /*#__PURE__*/React.createElement(StudentRow, {
    key: s.id,
    s: s
  }))) : Object.entries(byClass).map(([className, students]) => {
    const isOpen = !!expanded[className];
    const totalPunitions = students.reduce((s, e) => s + e.count, 0);
    const totalToilettes = students.reduce((s, e) => s + e.toiletteCount, 0);
    return /*#__PURE__*/React.createElement("div", {
      key: className,
      className: "class-card"
    }, /*#__PURE__*/React.createElement("button", {
      className: "class-head-toggle",
      onClick: () => toggle(className)
    }, /*#__PURE__*/React.createElement("span", {
      className: "class-head-title"
    }, /*#__PURE__*/React.createElement("span", {
      className: "chevron"
    }, isOpen ? "▾" : "▸"), /*#__PURE__*/React.createElement("h3", null, className)), /*#__PURE__*/React.createElement("span", {
      className: "class-count"
    }, students.length, " élève", students.length > 1 ? "s" : "", totalPunitions > 0 && /*#__PURE__*/React.createElement("span", {
      style: {
        marginLeft: 6
      }
    }, "· ", totalPunitions, " pun."), totalToilettes > 0 && /*#__PURE__*/React.createElement("span", {
      style: {
        marginLeft: 4
      }
    }, "· 🚻", totalToilettes))), isOpen && /*#__PURE__*/React.createElement("div", {
      className: "class-body",
      style: {
        padding: "0 8px 8px"
      }
    }, students.map(s => /*#__PURE__*/React.createElement(StudentRow, {
      key: s.id,
      s: s
    }))));
  }));
}
function StudentHistoryModal({
  student,
  punitions,
  toilettes,
  warnings,
  onClose,
  onAskDelete,
  onExport,
  onDeleteToilette,
  onDeleteWarning
}) {
  if (!student) return null;
  const sorted = [...punitions].sort((a, b) => new Date(b.dateGiven) - new Date(a.dateGiven));
  const sortedToilettes = [...(toilettes || [])].sort((a, b) => new Date(b.date) - new Date(a.date));
  const sortedWarnings = [...(warnings || [])].sort((a, b) => new Date(b.date) - new Date(a.date));
  const statusLabel = {
    due: "En attente",
    nonrendue: "Non rendue",
    retenue: "Retenue effectuée",
    rendu: "Rendu"
  };
  return /*#__PURE__*/React.createElement("div", {
    style: overlayStyle
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...cardStyle,
      maxHeight: "80vh",
      overflowY: "auto"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "flex-start"
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h3", {
    style: {
      fontFamily: "var(--font-display)",
      fontSize: 20,
      margin: "0 0 2px",
      color: "var(--ink)"
    }
  }, student.name), /*#__PURE__*/React.createElement("p", {
    style: {
      color: "var(--ink-soft)",
      fontSize: 13,
      margin: "0 0 16px"
    }
  }, student.className)), /*#__PURE__*/React.createElement("button", {
    className: "act act-gold export-btn-small",
    onClick: onExport
  }, "⇩ PDF")), sortedWarnings.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontWeight: 700,
      fontSize: 13,
      color: "var(--ink-soft)",
      textTransform: "uppercase",
      letterSpacing: "0.05em",
      margin: "0 0 8px"
    }
  }, "⚠ Avertissements (", sortedWarnings.length, ")"), sortedWarnings.map(w => /*#__PURE__*/React.createElement("div", {
    key: w.id,
    className: "history-detail-row"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontWeight: 600,
      color: "var(--ink)"
    }
  }, fmtDate(w.date)), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: "var(--ink-soft)"
    }
  }, w.motifLabel)), /*#__PURE__*/React.createElement("button", {
    className: "link-danger",
    onClick: () => onDeleteWarning(w.id)
  }, "Supprimer")))), sorted.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontWeight: 700,
      fontSize: 13,
      color: "var(--ink-soft)",
      textTransform: "uppercase",
      letterSpacing: "0.05em",
      margin: `${sortedWarnings.length > 0 ? "16px" : "0"} 0 8px`
    }
  }, "Punitions (", sorted.length, ")"), sorted.map(p => /*#__PURE__*/React.createElement("div", {
    key: p.id,
    className: "history-detail-row"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontWeight: 600,
      color: "var(--ink)"
    }
  }, fmtDate(p.dateGiven)), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: "var(--ink-soft)"
    }
  }, p.items.map(i => i.label).join(", "), " — ", p.totalPages, " ", p.unit ? pluralize(p.unit, p.totalPages) : ""), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "var(--ink-faint)"
    }
  }, statusLabel[p.status], p.status === "retenue" && p.heuresRetenue ? ` · ${p.heuresRetenue}h` : "")), /*#__PURE__*/React.createElement("button", {
    className: "link-danger",
    onClick: () => onAskDelete(p.id)
  }, "Supprimer")))), sortedToilettes.length > 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontWeight: 700,
      fontSize: 13,
      color: "var(--ink-soft)",
      textTransform: "uppercase",
      letterSpacing: "0.05em",
      margin: "16px 0 8px"
    }
  }, "🚻 Toilettes (", sortedToilettes.length, " fois)"), sortedToilettes.map(t => /*#__PURE__*/React.createElement("div", {
    key: t.id,
    className: "history-detail-row"
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontWeight: 600,
      color: "var(--ink)"
    }
  }, fmtDateTime(t.date)), /*#__PURE__*/React.createElement("button", {
    className: "link-danger",
    onClick: () => onDeleteToilette(t.id)
  }, "Supprimer")))), sorted.length === 0 && sortedToilettes.length === 0 && sortedWarnings.length === 0 && /*#__PURE__*/React.createElement("p", {
    style: {
      color: "var(--ink-soft)",
      fontSize: 14
    }
  }, "Aucun historique pour cet élève."), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "flex-end",
      marginTop: 16
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onClose,
    style: btnPrimary
  }, "Fermer"))));
}

// ---------- Parametres Tab ----------
function ParametresTab({
  motifs,
  onAdd,
  onDelete,
  onUpdate,
  trimesters,
  onUpdateTrimester,
  maxToilettes,
  onUpdateMaxToilettes,
  onExportData,
  onImportClick,
  onExportRoster,
  onImportRosterClick
}) {
  const [label, setLabel] = useState("");
  const [pages, setPages] = useState("");
  const [unit, setUnit] = useState("");
  return /*#__PURE__*/React.createElement("div", {
    className: "list"
  }, /*#__PURE__*/React.createElement("h1", {
    className: "page-title"
  }, "Réglages"), /*#__PURE__*/React.createElement("p", {
    className: "page-sub"
  }, "Motifs, quantité et unité (pages, lignes, exercices…) associés par défaut. La colonne ⚠ indique le nombre d'avertissements autorisés avant punition (0 = punition directe)."), /*#__PURE__*/React.createElement("table", {
    className: "motif-table"
  }, /*#__PURE__*/React.createElement("colgroup", null, /*#__PURE__*/React.createElement("col", null), /*#__PURE__*/React.createElement("col", {
    style: {
      width: 44
    }
  }), /*#__PURE__*/React.createElement("col", {
    style: {
      width: 78
    }
  }), /*#__PURE__*/React.createElement("col", {
    style: {
      width: 52
    }
  }), /*#__PURE__*/React.createElement("col", {
    style: {
      width: 44
    }
  })), /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", {
    className: "motif-th"
  }, "Motif"), /*#__PURE__*/React.createElement("th", {
    className: "motif-th",
    style: {
      textAlign: "center"
    }
  }, "Qté"), /*#__PURE__*/React.createElement("th", {
    className: "motif-th",
    style: {
      textAlign: "center"
    }
  }, "Unité"), /*#__PURE__*/React.createElement("th", {
    className: "motif-th",
    style: {
      textAlign: "center"
    }
  }, "⚠"), /*#__PURE__*/React.createElement("th", null))), /*#__PURE__*/React.createElement("tbody", null, motifs.map(m => /*#__PURE__*/React.createElement("tr", {
    key: m.id
  }, /*#__PURE__*/React.createElement("td", {
    className: "motif-td"
  }, /*#__PURE__*/React.createElement("input", {
    className: "input",
    style: {
      width: "100%"
    },
    value: m.label,
    onChange: e => onUpdate(m.id, {
      label: e.target.value
    })
  })), /*#__PURE__*/React.createElement("td", {
    className: "motif-td"
  }, /*#__PURE__*/React.createElement("input", {
    className: "input",
    style: {
      width: "100%"
    },
    type: "number",
    min: "1",
    value: m.pages,
    onChange: e => onUpdate(m.id, {
      pages: Number(e.target.value)
    })
  })), /*#__PURE__*/React.createElement("td", {
    className: "motif-td"
  }, /*#__PURE__*/React.createElement("input", {
    className: "input",
    style: {
      width: "100%"
    },
    value: m.unit || "page",
    onChange: e => onUpdate(m.id, {
      unit: e.target.value
    })
  })), /*#__PURE__*/React.createElement("td", {
    className: "motif-td"
  }, /*#__PURE__*/React.createElement("input", {
    className: "input",
    style: {
      width: "100%"
    },
    type: "number",
    min: "0",
    value: m.maxWarnings || 0,
    onChange: e => onUpdate(m.id, {
      maxWarnings: Number(e.target.value)
    })
  })), /*#__PURE__*/React.createElement("td", {
    className: "motif-td",
    style: {
      textAlign: "center"
    }
  }, /*#__PURE__*/React.createElement("button", {
    className: "icon-btn",
    onClick: () => onDelete(m.id)
  }, "✕")))))), /*#__PURE__*/React.createElement("div", {
    className: "inline-form motif-add-row"
  }, /*#__PURE__*/React.createElement("input", {
    className: "input",
    placeholder: "Nouveau motif",
    value: label,
    onChange: e => setLabel(e.target.value)
  }), /*#__PURE__*/React.createElement("input", {
    className: "input",
    style: {
      flex: "0 0 44px",
      width: 44,
      minWidth: 44,
      maxWidth: 44,
      padding: "12px 4px",
      textAlign: "center"
    },
    type: "number",
    min: "1",
    placeholder: "Qté",
    value: pages,
    onChange: e => setPages(e.target.value)
  }), /*#__PURE__*/React.createElement("input", {
    className: "input",
    style: {
      flex: "0 0 64px",
      width: 64,
      minWidth: 64,
      maxWidth: 64,
      padding: "12px 6px"
    },
    placeholder: "Unité",
    value: unit,
    onChange: e => setUnit(e.target.value)
  }), /*#__PURE__*/React.createElement("button", {
    className: "act act-ok",
    style: {
      flex: "0 0 auto",
      padding: "9px 12px",
      fontSize: 12.5
    },
    onClick: () => {
      onAdd(label, pages, unit);
      setLabel("");
      setPages("");
      setUnit("");
    }
  }, "+ Motif")), /*#__PURE__*/React.createElement("div", {
    className: "backup-card"
  }, /*#__PURE__*/React.createElement("h3", null, "🚻 Avertissements — Toilettes"), /*#__PURE__*/React.createElement("p", {
    className: "page-sub",
    style: {
      margin: "0 0 12px"
    }
  }, "Nombre de passages aux toilettes autorisés avant qu'un avertissement soit automatiquement enregistré. Mettre 0 pour ne pas limiter."), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("input", {
    className: "input tiny",
    type: "number",
    min: "0",
    value: maxToilettes,
    onChange: e => onUpdateMaxToilettes(Math.max(0, Number(e.target.value) || 0))
  }), /*#__PURE__*/React.createElement("span", {
    className: "page-sub",
    style: {
      margin: 0
    }
  }, maxToilettes === 0 ? "Illimité (aucun avertissement automatique)" : `Avertissement au ${maxToilettes}e passage`))), /*#__PURE__*/React.createElement("div", {
    className: "backup-card"
  }, /*#__PURE__*/React.createElement("h3", null, "Trimestres"), /*#__PURE__*/React.createElement("p", {
    className: "page-sub",
    style: {
      margin: "0 0 12px"
    }
  }, "Dates de début et fin de chaque trimestre. Si elles ne sont pas renseignées, toutes les données sont comptabilisées dans le Trimestre 1."), (trimesters || DEFAULT_TRIMESTERS).map((t, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    className: "trimester-row"
  }, /*#__PURE__*/React.createElement("div", {
    className: "trimester-label"
  }, t.label), /*#__PURE__*/React.createElement("div", {
    className: "trimester-dates"
  }, /*#__PURE__*/React.createElement("label", {
    className: "date-label"
  }, "Début", /*#__PURE__*/React.createElement("input", {
    type: "date",
    className: "input date-input",
    value: t.start || "",
    onChange: e => onUpdateTrimester(i, {
      start: e.target.value
    })
  })), /*#__PURE__*/React.createElement("label", {
    className: "date-label"
  }, "Fin", /*#__PURE__*/React.createElement("input", {
    type: "date",
    className: "input date-input",
    value: t.end || "",
    onChange: e => onUpdateTrimester(i, {
      end: e.target.value
    })
  })))))), /*#__PURE__*/React.createElement("div", {
    className: "backup-card"
  }, /*#__PURE__*/React.createElement("h3", null, "Classes & élèves"), /*#__PURE__*/React.createElement("p", {
    className: "page-sub",
    style: {
      margin: "0 0 12px"
    }
  }, "Exporte uniquement les noms des classes et des élèves (sans les punitions), pour les importer dans l'application Tirage au sort — ou inversement."), /*#__PURE__*/React.createElement("div", {
    className: "backup-actions"
  }, /*#__PURE__*/React.createElement("button", {
    className: "act act-ok",
    onClick: onExportRoster
  }, "⇩ Exporter classes & élèves"), /*#__PURE__*/React.createElement("button", {
    className: "act act-gold",
    onClick: onImportRosterClick
  }, "⇧ Importer classes & élèves"))), /*#__PURE__*/React.createElement("div", {
    className: "backup-card"
  }, /*#__PURE__*/React.createElement("h3", null, "Sauvegarde des données"), /*#__PURE__*/React.createElement("p", {
    className: "page-sub",
    style: {
      margin: "0 0 12px"
    }
  }, "Les données restent sur cet appareil uniquement. Exporte un fichier de sauvegarde de temps en temps pour pouvoir les récupérer en cas de changement de téléphone ou de problème."), /*#__PURE__*/React.createElement("div", {
    className: "backup-actions"
  }, /*#__PURE__*/React.createElement("button", {
    className: "act act-ok",
    onClick: onExportData
  }, "⇩ Exporter une sauvegarde"), /*#__PURE__*/React.createElement("button", {
    className: "act act-gold",
    onClick: onImportClick
  }, "⇧ Importer une sauvegarde"))));
}

// ---------- Styles ----------
const CSS = `
:root {
  --paper: #FAF6EC;
  --ink: #1B2A4A;
  --ink-soft: #54627A;
  --ink-faint: #93A0B5;
  --ink-red: #B23A33;
  --gold: #D9A441;
  --ok-green: #3B7A57;
  --rule: #DCD3BE;
  --font-display: Georgia, 'Iowan Old Style', serif;
  --font-body: -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif;
  --font-stamp: 'Courier New', monospace;
}
html, body { margin: 0; padding: 0; width: 100%; height: 100%; }
#root { width: 100%; min-height: 100vh; }
* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
.capp {
  width: 100%;
  min-height: 100vh;
  background: var(--paper);
  background-image: repeating-linear-gradient(180deg, transparent, transparent 33px, rgba(27,42,74,0.045) 34px);
  color: var(--ink);
  font-family: var(--font-body);
  display: flex;
  flex-direction: column;
}
.topbar { padding: env(safe-area-inset-top) 0 0; background: var(--ink); }
.topbar-inner { padding: 14px 20px 16px; }
.brand { color: var(--paper); font-family: var(--font-display); font-size: 20px; font-weight: 700; display:flex; align-items:center; gap:8px; letter-spacing: 0.01em;}
.brand-mark { color: var(--gold); font-size: 22px; }
.content { flex: 1; padding: 18px 16px 90px; max-width: 560px; margin: 0 auto; width: 100%; }
.page-title { font-family: var(--font-display); font-size: 26px; margin: 4px 0 2px; }
.page-sub { color: var(--ink-soft); font-size: 13.5px; margin: 0 0 16px; }

.tabbar {
  position: fixed; bottom: 0; left: 0; right: 0;
  display: flex; background: var(--paper);
  border-top: 1px solid var(--rule);
  padding-bottom: env(safe-area-inset-bottom);
  z-index: 50;
}
.tabbtn {
  flex: 1; display: flex; flex-direction: column; align-items: center; gap: 2px;
  background: none; border: none; padding: 9px 0 7px; color: var(--ink-faint);
  font-size: 11px; font-family: var(--font-body); cursor: pointer;
}
.tabicon { font-size: 19px; }
.tabbtn.active { color: var(--ink-red); }

.list { display: flex; flex-direction: column; gap: 10px; }

.punition-row {
  background: #fff; border: 1px solid var(--rule); border-radius: 14px;
  padding: 14px; display: flex; flex-direction: column; gap: 10px;
}
.punition-row.overdue { border-color: var(--ink-red); background: #FFF6F5; }
.punition-main { display: flex; flex-direction: column; gap: 2px; }
.p-name { font-weight: 700; font-size: 16px; }
.p-meta { color: var(--ink-soft); font-size: 13px; }
.p-pages { font-size: 13px; color: var(--ink-soft); display: flex; align-items: center; gap: 8px; }
.overdue-name { font-family: var(--font-display); font-size: 21px; color: var(--ink-red); }
.overdue-meta { color: var(--ink-red); font-weight: 600; }
.overdue-pages { color: var(--ink-red); font-weight: 700; font-size: 14.5px; }

.punition-actions { display: flex; gap: 8px; }
.act { flex: 1; border: none; border-radius: 9px; padding: 9px 6px; font-size: 12.5px; font-weight: 700; cursor: pointer; min-height: 44px; }
.act-warn { background: #F4DEDB; color: var(--ink-red); }
.act-gold { background: #F3E2BC; color: #7A5A14; }
.act-ok { background: #DDEEE2; color: var(--ok-green); }

.empty { text-align: center; padding: 60px 20px; color: var(--ink-soft); }
.empty-mark { font-size: 40px; margin-bottom: 8px; }
.empty h2 { font-family: var(--font-display); color: var(--ink); margin: 0 0 6px; }

.inline-form { display: flex; gap: 8px; margin-bottom: 14px; }
.motif-add-row { flex-wrap: nowrap; }
.motif-add-row .input:first-child { min-width: 0; }
.inline-form.small { margin-top: 10px; margin-bottom: 0; }
.input { flex: 1; border: 1px solid var(--rule); border-radius: 9px; padding: 12px 12px; font-size: 16px; background: #fff; color: var(--ink); font-family: var(--font-body); min-height: 44px; }
.input.small { flex: 0 0 70px; width: 70px; max-width: 70px; min-width: 70px; padding-left: 8px; padding-right: 8px; }
.input.tiny { flex: 0 0 52px; width: 52px; max-width: 52px; min-width: 52px; padding-left: 8px; padding-right: 8px; }

.class-card { background: #fff; border: 1px solid var(--rule); border-radius: 14px; overflow: hidden; }
.class-head-toggle { width: 100%; background: none; border: none; padding: 14px; display: flex; align-items: center; justify-content: space-between; gap: 10px; cursor: pointer; text-align: left; }
.class-head-title { display: flex; align-items: center; gap: 8px; }
.class-head-title h3 { font-family: var(--font-display); margin: 0; font-size: 18px; color: var(--ink); }
.chevron { color: var(--ink-faint); font-size: 13px; width: 12px; flex-shrink: 0; }
.class-count { font-size: 12px; color: var(--ink-soft); white-space: nowrap; }
.class-body { padding: 0 14px 14px; border-top: 1px solid var(--rule); }
.class-body-actions { display: flex; justify-content: space-between; align-items: center; padding: 10px 0 2px; }
.link-action { background: none; border: none; color: inherit; text-decoration: underline; font-size: 14px; min-height: 44px; padding: 0 4px; cursor: pointer; font-family: inherit; opacity: .85; }
.student-row { display: flex; align-items: center; justify-content: space-between; padding: 0; border-bottom: 1px dashed var(--rule); min-height: 44px; }
.student-row:last-of-type { border-bottom: none; }
.student-name { flex: 1; background: none; border: none; font-size: 14.5px; color: var(--ink); text-align: left; cursor: pointer; padding: 12px 4px 12px 0; min-height: 44px; }
.student-name:active { color: var(--ink-red); }
.icon-btn { background: none; border: none; color: var(--ink-faint); font-size: 15px; cursor: pointer; padding: 11px 12px; min-width: 44px; min-height: 44px; display: inline-flex; align-items: center; justify-content: center; }
.toilette-btn { background: none; border: none; font-size: 18px; cursor: pointer; padding: 8px 10px; min-width: 44px; min-height: 44px; display: inline-flex; align-items: center; justify-content: center; opacity: 0.7; }
.student-add-form { margin-top: 10px; display: flex; flex-direction: column; gap: 6px; }
.student-edit-form { padding: 8px 0; display: flex; flex-direction: column; gap: 6px; background: var(--paper); border-radius: 8px; }
.student-add-row1 { display: flex; gap: 6px; }
.student-add-row2 { display: flex; gap: 6px; }
.student-add-row1 .input, .student-add-row2 .input { flex: 1; }
.sexe-badge { display: inline-block; font-size: 10px; font-weight: 700; color: var(--ink-soft); border: 1px solid var(--rule); border-radius: 4px; padding: 1px 5px; margin-left: 6px; vertical-align: middle; }
.sexe-select { flex: 0 0 60px !important; width: 60px; min-width: 60px; max-width: 60px; text-align: center; padding-left: 6px; padding-right: 6px; }
.link-danger { background: none; border: none; color: var(--ink-red); font-size: 12.5px; cursor: pointer; font-weight: 600; padding: 10px 4px; min-height: 44px; display: inline-flex; align-items: center; }

.history-row { width: 100%; background: #fff; border: 1px solid var(--rule); border-radius: 14px; padding: 14px; display: flex; justify-content: space-between; align-items: center; cursor: pointer; text-align: left; }
.history-stats { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; font-size: 12.5px; color: var(--ink-soft); }
.history-detail-row { display: flex; justify-content: space-between; align-items: flex-start; padding: 10px 0; border-bottom: 1px dashed var(--rule); gap: 10px; }

.motif-grid { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
.motif-chip { border: 1px solid var(--rule); background: #fff; border-radius: 20px; padding: 8px 14px; font-size: 13.5px; cursor: pointer; display: flex; gap: 6px; align-items: center; color: var(--ink); }
.motif-chip.selected { background: var(--ink); color: var(--paper); border-color: var(--ink); }
.motif-chip.warning-chip { border-color: var(--gold); background: #FFF8E7; color: #7A5A14; }
.motif-chip.warning-chip:active { background: #F3E2BC; }
.chip-pages { font-size: 11px; opacity: 0.7; }
.chip-exhausted { color: var(--ink-red); opacity: 1; font-weight: 700; }
.section-label { font-size: 12px; font-weight: 700; color: var(--ink-soft); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 6px; }
.custom-row { display: flex; gap: 8px; margin-bottom: 10px; }
.selected-summary { background: #F3EFE2; border-radius: 10px; padding: 10px 12px; font-size: 13px; color: var(--ink-soft); }

.motif-table { width: 100%; border-collapse: separate; border-spacing: 0 6px; }
.motif-th { font-size: 11px; color: var(--ink-faint); font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; padding-bottom: 2px; }
.motif-td { padding-right: 6px; vertical-align: middle; }
.motif-td:last-child { padding-right: 0; }
.motif-header-row { display: flex; gap: 8px; align-items: center; padding-bottom: 4px; }
.motif-header-label { flex: 1; font-size: 11px; color: var(--ink-faint); font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; }
.motif-header-small { flex: 0 0 70px; width: 70px; font-size: 14px; color: var(--ink-faint); font-weight: 700; text-align: center; }
.motif-header-tiny { flex: 0 0 52px; width: 52px; font-size: 14px; color: var(--ink-faint); font-weight: 700; text-align: center; }
.section-label { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--ink-soft); margin-bottom: 6px; }
.warning-chip { background: #FFF8E6 !important; border-color: var(--gold) !important; color: #7A5A14 !important; }
.warning-chip.selected { background: var(--gold) !important; color: #fff !important; }
.chip-exhausted { color: var(--ink-red) !important; text-decoration: line-through; }

.hist-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
.class-section-header { font-family: var(--font-display); font-size: 13px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--ink-soft); margin: 6px 2px -2px; }
.class-section-header:first-child { margin-top: 0; }
.export-btn { flex: 0 0 auto; padding: 9px 14px; white-space: nowrap; }
.export-btn-small { flex: 0 0 auto; padding: 7px 12px; font-size: 12px; }
.search-input { margin-bottom: 14px; }

.backup-card { background: #fff; border: 1px solid var(--rule); border-radius: 14px; padding: 16px; margin-top: 6px; }
.backup-card h3 { font-family: var(--font-display); margin: 0 0 6px; font-size: 17px; }

.trimester-row { padding: 10px 0; border-bottom: 1px dashed var(--rule); }
.trimester-row:last-child { border-bottom: none; }
.trimester-label { font-weight: 700; font-size: 14px; color: var(--ink); margin-bottom: 6px; }
.trimester-dates { display: flex; gap: 10px; flex-wrap: wrap; }
.date-label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--ink-soft); flex: 1; min-width: 130px; }
.date-input { font-size: 14px !important; padding: 8px 10px !important; }

.trimester-stats { display: flex; gap: 6px; flex-wrap: wrap; padding-top: 2px; }
.trimester-badge { font-size: 11.5px; color: var(--ink-soft); background: var(--paper); border: 1px solid var(--rule); border-radius: 12px; padding: 2px 8px; }
.backup-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.backup-actions .act { flex: 1 1 160px; }

.toast {
  position: fixed; bottom: 78px; left: 50%; transform: translateX(-50%);
  background: var(--ink); color: var(--paper); padding: 10px 14px 10px 18px; border-radius: 30px;
  font-size: 13.5px; z-index: 200; box-shadow: 0 6px 18px rgba(0,0,0,0.25);
  display: flex; align-items: center; gap: 10px; white-space: nowrap;
}
.toast-undo {
  background: var(--gold); color: var(--ink); border: none; border-radius: 20px;
  padding: 5px 12px; font-size: 12.5px; font-weight: 700; cursor: pointer;
}

.print-report { display: none; }

@media print {
  .topbar, .tabbar, .content, .toast { display: none !important; }
  .print-report {
    display: block !important;
    font-family: var(--font-body);
    color: #111;
    padding: 20px;
  }
  .print-report h1 { font-family: var(--font-display); font-size: 22px; margin: 0 0 2px; }
  .print-date { color: #555; font-size: 12px; margin: 0 0 20px; }
  .print-student { margin-bottom: 22px; page-break-inside: avoid; }
  .print-student h2 { font-size: 15px; margin: 0 0 6px; border-bottom: 1px solid #999; padding-bottom: 4px; }
  .print-class { font-weight: 400; color: #555; font-size: 13px; }
  .print-report table { width: 100%; border-collapse: collapse; font-size: 12px; }
  .print-report th, .print-report td { text-align: left; padding: 5px 8px; border-bottom: 1px solid #ddd; }
  .print-report th { color: #444; font-weight: 600; }
}
`;
const rootEl = document.getElementById("root");
ReactDOM.createRoot(rootEl).render(React.createElement(App));
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
  });
}
