'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import styles from './StoreReadiness.module.css'

interface Step { id: string; title: string; description: string; href: string; done: boolean; required: boolean }

export default function StoreReadiness() {
  const [steps, setSteps] = useState<Step[] | null>(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setError(''); setSteps(null)
    async function load() {
      try {
        const response = await fetch('/api/store/readiness', { cache: 'no-store', signal: controller.signal })
        const data = await response.json()
        if (!response.ok || !Array.isArray(data.steps)) throw new Error(data.error || 'Não foi possível conferir sua loja.')
        if (!controller.signal.aborted) setSteps(data.steps)
      } catch (e) {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Confira sua conexão e tente novamente.')
      }
    }
    load()
    return () => controller.abort()
  }, [retry])

  if (error) return <div className="card mb-16" role="alert"><p>{error}</p><button type="button" className="secondary" onClick={() => setRetry(v => v + 1)}>Conferir novamente</button></div>
  if (!steps) return <div className="card mb-16" role="status">Conferindo a configuração da sua loja...</div>
  const required = steps.filter(s => s.required)
  const completed = required.filter(s => s.done).length
  const ready = completed === required.length
  return <details className={`card mb-16 ${styles.checklist}`} open={!ready}>
    <summary>
      <span><strong>{ready ? 'Configuração essencial concluída' : 'Prepare sua loja para vender'}</strong><span className={styles.subtitle}>{completed} de {required.length} etapas essenciais concluídas · Ver checklist</span></span>
    </summary>
    <div className={styles.progress} role="progressbar" aria-label="Configuração essencial" aria-valuenow={completed} aria-valuemin={0} aria-valuemax={required.length}><span style={{ width: `${completed / required.length * 100}%` }} /></div>
    <ul className={styles.steps}>
      {steps.map(step => <li key={step.id}>
        <Link href={step.href} className={styles.step}>
          <span className={styles.icon} data-done={step.done} aria-hidden="true">{step.done ? '✓' : '→'}</span>
          <span><strong>{step.title}</strong><span className={styles.description}>{step.description}</span><span className={styles.status}>{step.done ? 'Concluído' : step.required ? 'Pendente' : 'Opcional'}</span></span>
        </Link>
      </li>)}
    </ul>
    <p className={styles.subtitle}>O checklist acompanha suas configurações salvas. Cada etapa abre a tela correspondente.</p>
  </details>
}
