"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, Maximize2, X, ZoomIn, ZoomOut } from "lucide-react";
import { motion, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import { useRef, useState, useSyncExternalStore, type MouseEvent, type PointerEvent } from "react";
import type { Project } from "@/data/projects";
import styles from "./featured-project-carousel.module.css";

const staticQuery = "(prefers-reduced-motion: reduce), (max-height: 560px), (max-width: 800px) and (max-height: 675px)";
function subscribe(onChange: () => void) {
  const media = window.matchMedia(staticQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

const number = (value: number) => String(value).padStart(2, "0");

function ProjectPreview({ project, scale, angle, stacked }: {
  project: Project;
  scale: MotionValue<number>;
  angle: MotionValue<number>;
  stacked: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const lens = useRef<HTMLSpanElement>(null);
  const [zoomed, setZoomed] = useState(false);
  const spring = { stiffness: 180, damping: 24 };
  const tilt = useSpring(0, spring);
  const turn = useSpring(0, spring);
  const rotateY = useTransform(() => angle.get() + turn.get());
  const src = project.previewImage ?? project.heroImage;
  const alt = project.screenshots[0]?.alt ?? project.name;

  function inspect(event: PointerEvent<HTMLSpanElement>) {
    if (event.pointerType !== "mouse" || !lens.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Local coordinates follow the surface even as the browser frame rotates.
    const { offsetX: x, offsetY: y } = event.nativeEvent;
    const { clientWidth: w, clientHeight: h } = event.currentTarget;
    turn.set((x / w - .5) * 7);
    tilt.set((.5 - y / h) * 6);
    const glass = lens.current;
    const radius = glass.offsetWidth / 2;
    glass.style.transform = `translate3d(${x - radius}px, ${y - radius}px, 0)`;
    glass.style.backgroundSize = `${w * 2}px auto`;
    glass.style.backgroundPosition = `${radius - x * 2}px ${radius - y * 2}px`;
    glass.style.opacity = "1";
  }

  function reset() {
    turn.set(0);
    tilt.set(0);
    if (lens.current) lens.current.style.opacity = "0";
  }

  function toggleZoom(event: MouseEvent<HTMLButtonElement>) {
    const image = event.currentTarget;
    const viewport = image.parentElement!;
    const rect = image.getBoundingClientRect();
    const x = event.detail ? (event.clientX - rect.left) / rect.width : .5;
    const y = event.detail ? (event.clientY - rect.top) / rect.height : .5;
    setZoomed(!zoomed);
    requestAnimationFrame(() => {
      viewport.scrollLeft = x * image.offsetWidth - viewport.clientWidth / 2;
      viewport.scrollTop = y * image.offsetHeight - viewport.clientHeight / 2;
    });
  }

  return <>
    <motion.button type="button" className={styles.screen} aria-label={`Enlarge ${project.name} preview`}
      aria-haspopup="dialog" onClick={() => { reset(); dialog.current?.showModal(); }}
      style={stacked ? undefined : { scale, rotateY, rotateX: tilt }}>
      <span className={styles.bar}><i />{new URL(project.liveUrl).hostname}<Maximize2 size={13} /></span>
      <span className={styles.surface} onPointerMove={inspect} onPointerLeave={reset} onPointerCancel={reset}>
        <Image src={src} alt={alt} width={1440} height={700} unoptimized draggable={false} />
        <span ref={lens} className={styles.lens} style={{ backgroundImage: `url("${src}")` }} />
      </span>
    </motion.button>
    <dialog ref={dialog} className={styles.viewer} aria-label={`${project.name} preview`}
      onClose={() => setZoomed(false)} onClick={event => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}>
      <div className={styles.toolbar}>
        <strong>{project.name}</strong>
        <button type="button" aria-label="Close preview" onClick={() => dialog.current?.close()}><X size={20} /></button>
      </div>
      <div className={styles.viewport}>
        <button type="button" className={styles.detail} aria-label={zoomed ? "Zoom out" : "Zoom in"}
          aria-pressed={zoomed} onClick={toggleZoom} style={{ backgroundImage: `url("${src}")` }}>
          <Image src={project.heroImage} width={1440} height={700} unoptimized alt={alt} draggable={false} />
        </button>
      </div>
      <div className={styles.viewerHint}>
        {zoomed ? <ZoomOut size={15} /> : <ZoomIn size={15} />}
        {zoomed ? "Zoom out" : "Zoom in"}
      </div>
    </dialog>
  </>;
}

function Scene({ project, index, position, active, stacked }: {
  project: Project;
  index: number;
  position: MotionValue<number>;
  active: boolean;
  stacked: boolean;
}) {
  const local = useTransform(position, value => value - index);
  const opacity = useTransform(local, [-0.23, 0.14, 0.86, 1.23], [0, 1, 1, 0]);
  const scale = useTransform(local, [-0.23, 0.2, 0.8, 1.23], [0.8, 0.97, 1.03, 1.2]);
  const rotateY = useTransform(local, [-0.23, 1.23], [-22, 0]);
  const y = useTransform(local, [-0.23, 0.2, 0.8, 1.23], [85, 0, 0, -85]);
  const progress = useTransform(local, [0, 1], [0, 1]);

  return <motion.article className={styles.scene} inert={!stacked && !active}
    style={stacked ? undefined : { opacity }}>
    <motion.div className={styles.copy} style={stacked ? undefined : { y }}>
      <p className={styles.category}>{number(index + 1)} <span /> {project.category}</p>
      <h3>{project.name}</h3>
      <p className={styles.summary}>{project.summary}</p>
      <div className={styles.links}>
        <Link href={`/work/${project.slug}`}>View project <ArrowUpRight size={17} /></Link>
        <a href={project.liveUrl} target="_blank" rel="noopener noreferrer">Live site <ArrowUpRight size={15} /></a>
      </div>
    </motion.div>
    <ProjectPreview project={project} scale={scale} angle={rotateY} stacked={stacked} />
    {!stacked && active && <motion.div className={styles.progress} style={{ scaleX: progress }} />}
  </motion.article>;
}

export function FeaturedProjectCarousel({ projects }: { projects: Project[] }) {
  const section = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState(0);
  const stacked = useSyncExternalStore(subscribe, () => window.matchMedia(staticQuery).matches, () => false);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const position = useTransform(scrollYProgress, value => value * projects.length);
  useMotionValueEvent(position, "change", value => {
    setCurrent(Math.min(projects.length - 1, Math.max(0, Math.floor(value))));
  });

  function choose(index: number) {
    const track = section.current;
    if (!track) return;
    const distance = track.offsetHeight - window.innerHeight;
    window.scrollTo({ top: window.scrollY + track.getBoundingClientRect().top +
      distance * (index + 0.5) / projects.length, behavior: "smooth" });
  }

  if (!projects.length) return null;
  return <section ref={section} id="work" aria-labelledby="work-title"
    className={`chapter ${styles.reel} ${stacked ? styles.stacked : ""}`}
    style={{ height: stacked ? "auto" : `calc(100svh + ${projects.length * 80}svh)` }}>
    <div className={styles.stage}>
      <header className={styles.header}>
        <h2 id="work-title">Ideas, <em>shipped.</em></h2>
        <span>02 / The proof</span>
      </header>
      <div className={styles.scenes} key={stacked ? "list" : "reel"}>
        {projects.map((project, index) => <Scene key={project.slug} {...{ project, index, position, stacked }} active={current === index} />)}
      </div>
      <div className={styles.footer}>
        {!stacked && <nav aria-label="Featured projects">
          {projects.map((project, index) => <button key={project.slug} type="button"
            aria-label={project.name} aria-current={current === index ? "step" : undefined}
            onClick={() => choose(index)}>{number(index + 1)} <span>{project.name}</span></button>)}
        </nav>}
        <Link href="/work">See More <ArrowUpRight size={18} /></Link>
      </div>
      {!stacked && <div className={styles.hint}><ArrowDown size={14} /> Scroll to explore</div>}
    </div>
  </section>;
}
