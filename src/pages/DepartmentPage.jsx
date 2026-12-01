import { motion } from "framer-motion";
import { ArrowLeft, ArrowUpRight, BookOpen, GraduationCap, ExternalLink } from "lucide-react";
import { years } from "../data/departments";

export default function DepartmentPage({ department, onBack, onSelectSemester }) {
  return (
    <motion.div className="inner-page" initial={{ opacity: 0, x: 25 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3 }}>
      <button className="back-button" onClick={onBack}><ArrowLeft size={17} /> Back to departments</button>
      <section className="department-page-hero" style={{ "--card-color": department.color }}>
        <div className="department-hero-icon"><GraduationCap size={26} /></div>
        <span className="eyebrow">ACADEMIC DEPARTMENT</span>
        <h1>{department.code}</h1>
        <h2>{department.name}</h2>
        <p>{department.description}. Select your year and semester to explore materials.</p><a className="official-syllabus-link" href={department.syllabusUrl} target="_blank" rel="noreferrer"><ExternalLink size={16}/> Open official syllabus / course structure</a>
      </section>
      <div className="section-heading year-heading"><div><p className="eyebrow">ACADEMIC JOURNEY</p><h2>Choose year & semester</h2></div><div className="department-count">4 Years · 8 Semesters</div></div>
      <div className="year-grid">
        {years.map((year, index) => <motion.article className="year-card" key={year.label} whileHover={{ y: -4 }}>
          <div className="year-card-top"><span>YEAR 0{index + 1}</span><BookOpen size={19} /></div>
          <h3>{year.label}</h3>
          <div className="semester-list">{year.semesters.map((semester) => <button className="semester-button" key={semester} onClick={() => onSelectSemester(department, semester)}><span>{semester} Semester</span><ArrowUpRight size={16} /></button>)}</div>
        </motion.article>)}
      </div>
    </motion.div>
  );
}
