"use client"

import { create } from "zustand"
import { persist } from "zustand/middleware"
import { defaultState, useAnandaStore, type AnandaConfig } from "@/lib/ananda-store"

export interface AnandaProject {
  id: string
  name: string
  /** Stable unique reference shown on the final report; assigned once and never regenerated. */
  referenceNumber: string
  createdAt: number
  updatedAt: number
  config: AnandaConfig
}

interface ProjectsState {
  brandName: string
  projects: AnandaProject[]
  /** The project currently loaded into the configurator, or null while on My Projects. */
  activeProjectId: string | null
  setBrandName: (name: string) => void
  /** Creates an empty project, loads it into the configurator and returns its id. */
  createProject: () => string
  openProject: (id: string) => void
  renameProject: (id: string, name: string) => void
  duplicateProject: (id: string) => void
  deleteProject: (id: string) => void
  /** Writes the configurator's current values into the active project. */
  saveActive: () => void
  /** Saves the active project and returns to My Projects. */
  closeActive: () => void
  /** Wraps a configuration that was started before projects existed into a project. */
  adoptCurrent: () => void
}

const knownKeys = Object.keys(defaultState) as (keyof AnandaConfig)[]

function snapshotConfig(): AnandaConfig {
  const live = useAnandaStore.getState() as unknown as Record<string, unknown>
  return Object.fromEntries(knownKeys.map((key) => [key, live[key]])) as unknown as AnandaConfig
}

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `project-${Date.now()}-${Math.round(Math.random() * 1e6)}`
}

// No 0/O/1/I so a reference can be read out or typed without ambiguity.
const REFERENCE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"

function randomReferenceSegment(length: number) {
  const bytes = new Uint8Array(length)
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) crypto.getRandomValues(bytes)
  else for (let i = 0; i < length; i += 1) bytes[i] = Math.floor(Math.random() * 256)
  return Array.from(bytes, (b) => REFERENCE_ALPHABET[b % REFERENCE_ALPHABET.length]).join("")
}

/** Generates `ANA-XXXX-XXXX`, retrying until it does not collide with an existing reference. */
export function generateReferenceNumber(taken: Iterable<string>) {
  const used = new Set(taken)
  let reference = ""
  do {
    reference = `ANA-${randomReferenceSegment(4)}-${randomReferenceSegment(4)}`
  } while (used.has(reference))
  return reference
}

const referencesOf = (projects: AnandaProject[]) => projects.map((p) => p.referenceNumber).filter(Boolean)

/** Gives projects saved before reference numbers existed one, keeping every existing reference untouched. */
function withReferenceNumbers(projects: AnandaProject[]): AnandaProject[] {
  const taken = new Set<string>()
  const seen = new Set<string>()
  for (const p of projects) {
    if (p.referenceNumber && !seen.has(p.referenceNumber)) seen.add(p.referenceNumber)
  }
  seen.forEach((r) => taken.add(r))
  const claimed = new Set<string>()
  return projects.map((p) => {
    if (p.referenceNumber && !claimed.has(p.referenceNumber)) {
      claimed.add(p.referenceNumber)
      return p
    }
    const referenceNumber = generateReferenceNumber(taken)
    taken.add(referenceNumber)
    claimed.add(referenceNumber)
    return { ...p, referenceNumber }
  })
}

function nextProjectName(projects: AnandaProject[]) {
  const taken = new Set(projects.map((p) => p.name))
  let n = projects.length + 1
  while (taken.has(`Project ${n}`)) n += 1
  return `Project ${n}`
}

export const useProjectsStore = create<ProjectsState>()(
  persist(
    (set, get) => ({
      brandName: "",
      projects: [],
      activeProjectId: null,
      setBrandName: (brandName) => set({ brandName }),
      createProject: () => {
        const now = Date.now()
        const project: AnandaProject = {
          id: newId(),
          name: nextProjectName(get().projects),
          referenceNumber: generateReferenceNumber(referencesOf(get().projects)),
          createdAt: now,
          updatedAt: now,
          config: { ...defaultState },
        }
        set((state) => ({ projects: [...state.projects, project], activeProjectId: project.id }))
        useAnandaStore.setState({ ...defaultState, hasStarted: true })
        return project.id
      },
      openProject: (id) => {
        const project = get().projects.find((p) => p.id === id)
        if (!project) return
        set({ activeProjectId: id })
        useAnandaStore.setState({ ...defaultState, ...project.config, hasStarted: true })
      },
      renameProject: (id, name) => {
        const trimmed = name.trim()
        if (!trimmed) return
        set((state) => ({ projects: state.projects.map((p) => (p.id === id ? { ...p, name: trimmed } : p)) }))
      },
      duplicateProject: (id) => {
        const source = get().projects.find((p) => p.id === id)
        if (!source) return
        const now = Date.now()
        const copy: AnandaProject = {
          ...source,
          id: newId(),
          name: `${source.name} (copy)`,
          referenceNumber: generateReferenceNumber(referencesOf(get().projects)),
          createdAt: now,
          updatedAt: now,
          config: structuredClone(source.config),
        }
        set((state) => {
          const index = state.projects.findIndex((p) => p.id === id)
          const projects = [...state.projects]
          projects.splice(index + 1, 0, copy)
          return { projects }
        })
      },
      deleteProject: (id) => set((state) => ({
        projects: state.projects.filter((p) => p.id !== id),
        activeProjectId: state.activeProjectId === id ? null : state.activeProjectId,
      })),
      saveActive: () => {
        const { activeProjectId } = get()
        if (!activeProjectId) return
        const config = snapshotConfig()
        set((state) => ({
          projects: state.projects.map((p) => (p.id === activeProjectId ? { ...p, config, updatedAt: Date.now() } : p)),
        }))
      },
      closeActive: () => {
        get().saveActive()
        set({ activeProjectId: null })
        useAnandaStore.setState({ hasStarted: false })
      },
      adoptCurrent: () => {
        const now = Date.now()
        const project: AnandaProject = {
          id: newId(),
          name: nextProjectName(get().projects),
          referenceNumber: generateReferenceNumber(referencesOf(get().projects)),
          createdAt: now,
          updatedAt: now,
          config: snapshotConfig(),
        }
        set((state) => ({ projects: [...state.projects, project], activeProjectId: project.id }))
      },
    }),
    {
      name: "ananda-projects-v1",
      version: 1,
      partialize: (state) => ({ brandName: state.brandName, projects: state.projects, activeProjectId: state.activeProjectId }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<ProjectsState>
        return { ...current, ...saved, projects: withReferenceNumbers(saved.projects ?? current.projects) }
      },
    },
  ),
)
