import { motion } from "framer-motion";
import { ArrowLeft, BookOpen, FileText, Library, NotebookPen, ScrollText, Download, Search, Eye } from "lucide-react";
import { useState } from "react";
import { resourceTypes } from "../data/departments";
import { starterCatalog } from "../data/semesterCatalog";

const typeIcons = { "Syllabus": ScrollText, "Unit Notes": NotebookPen, "Textbooks": Library, "Mid Papers": FileText, "Previous Papers": FileText, "Lab Manuals": BookOpen, "Other": FileText };

export default function SemesterPage({ department, semester, regulation = "R23", files = [], onBack }) {
  const [resourceFilter, setResourceFilter] = useState("All resources");
  const [subjectFilter, setSubjectFilter] = useState("");
  const scoped = files.filter((f) => f.departmentCode === department.code && f.semester === semester && (f.regulation || "R23") === regulation);
  const visibleFiles = scoped.filter((f) => resourceFilter === "All resources" || f.type === resourceFilter);
  const uploadSubjectNames = [...new Set(scoped.filter((f) => f.subject && f.subject !== "All subjects").map((f) => f.subject))];
  const catalogNames = starterCatalog[department.code]?.[semester] || [];
  const subjects = [...new Set([...catalogNames, ...uploadSubjectNames])];
  const filteredSubjects = subjects.filter((s) => s.toLowerCase().includes(subjectFilter.toLowerCase()));
  return (
    <motion.div className="inner-page" initial={{ opacity: 0, x: 25 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3 }}>
      <button className="back-button" onClick={onBack}><ArrowLeft size={17} /> Back to department</button>
      <section className="department-page-hero semester-hero">
        <span className="eyebrow">SEMESTER RESOURCE CENTER · {regulation}</span><h1>{semester}</h1><h2>{department.code} · {department.name}</h2>
        <p>Subjects, notes, textbooks, papers and admin-uploaded resources for this semester.</p>
        
      </section>
      <div className="section-heading year-heading"><div><p className="eyebrow">SUBJECT DIRECTORY</p><h2>Subjects in this semester</h2></div><span className="department-count">{subjects.length} subjects</span></div>
      <div className="search-box subject-search"><Search size={18}/><input value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} placeholder="Search subjects..." /></div>
      {subjects.length ? <div className="subject-grid">{filteredSubjects.map((subject, i) => <motion.article className="subject-card" key={subject} whileHover={{ y: -3 }}><span className="subject-number">SUBJECT {String(i + 1).padStart(2, "0")}</span><BookOpen size={19}/><h3>{subject}</h3><p>{catalogNames.includes(subject) ? `${regulation} subject name from uploaded catalog.` : "Subject identified from admin-uploaded materials."}</p></motion.article>)}</div> : <div className="empty-state subject-catalog-empty"><BookOpen size={28}/><h3>Subject catalog not yet verified for this semester</h3><p>Subjects and syllabus are not preloaded. Upload your own syllabus and materials using the Admin panel.</p></div>}
      <section className="resources-section">
        <div className="section-heading"><div><p className="eyebrow">DOWNLOAD CENTER</p><h2>Academic resources</h2></div><span className="department-count">{scoped.length} uploaded</span></div>
        <div className="resource-filter-row"><select value={resourceFilter} onChange={(e) => setResourceFilter(e.target.value)}><option>All resources</option>{resourceTypes.map((type) => <option key={type}>{type}</option>)}</select></div>
        {visibleFiles.length ? <div className="resource-list">{visibleFiles.map((file) => {const Icon = typeIcons[file.type] || FileText; return <article className="resource-row" key={file.id}><div className="resource-file-icon"><Icon size={19}/></div><div className="resource-file-info"><strong>{file.name}</strong><span>{file.regulation || "R23"} · {file.type} · {file.subject || "All subjects"} · {file.fileSize || "File"}</span></div><a className="download-button" href={`/api/files/${file.id}/view`} target="_blank" rel="noreferrer" title="View document"><Eye size={17}/></a><a className="download-button" href={`/api/files/${file.id}/download`} title="Download"><Download size={17}/></a></article>;})}</div> : <div className="empty-state resource-empty"><Library size={28}/><h3>No {regulation} materials uploaded yet</h3><p>Admin-uploaded syllabus, notes, textbooks and papers for this regulation will appear in this section.</p></div>}
      </section>
    </motion.div>
  );
}
