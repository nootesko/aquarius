import { useState } from 'react'
import { motion } from 'motion/react'
import { CalendarDays, ChevronRight, FileText, Clock3, Home, MapPin, Plus, UserRound, Users, Wallet } from 'lucide-react'
import { personById, pushNotification, unitById, unitLabel, useStore } from '../lib/store.jsx'
import { fmtDate, uid } from '../lib/format.js'
import { href } from '../lib/router.js'
import { EASE } from '../lib/motion.js'
import { Avatar, Badge, Button, Card, Empty, Field, Input, Modal, Notice, PageHeader, Progress, Select, Tabs, Textarea, cx } from '../ui/kit.jsx'

/* Grupos criados pelos moradores: cada um diz onde acontece, quanto custa e
   quantas pessoas precisa para começar. Qualquer morador pode sugerir um. */

const CATEGORIAS = ['Cultura', 'Jogos', 'Esporte', 'Bem-estar', 'Música', 'Crianças', 'Outros']

const custoLabel = (c) => (c.custo ? `R$ ${c.custo.toLocaleString('pt-BR')} ${c.custoInfo || 'por mês'}` : 'Gratuito')
export const grupoAtivo = (c) => !c.minimo || c.inscritos.length >= c.minimo

/* Entrar ou sair de um grupo (usado na lista e na página do grupo) */
function useToggleGrupo() {
  const { user, mutate, toast } = useStore()
  return (c) => {
    const inside = c.inscritos.includes(user.id)
    const willStart = !inside && !grupoAtivo(c) && c.inscritos.length + 1 >= c.minimo
    mutate(
      (d) => {
        const x = d.activities.find((y) => y.id === c.id)
        x.inscritos = inside ? x.inscritos.filter((p) => p !== user.id) : [...x.inscritos, user.id]
        if (willStart && c.organizadorId && c.organizadorId !== user.id)
          pushNotification(d, c.organizadorId, 'Seu grupo vai começar!', `${c.titulo} atingiu o mínimo de ${c.minimo} participantes.`, `morador/atividades/${c.id}`)
      },
      { acao: inside ? 'Saiu do grupo' : 'Entrou no grupo', alvo: c.titulo },
    )
    toast(inside ? `Você saiu do grupo ${c.titulo}` : willStart ? `${c.titulo} atingiu o mínimo e vai começar!` : `Você entrou no grupo ${c.titulo}`)
  }
}

export function Grupos({ parts = [] }) {
  if (parts[0]) return <GrupoDetalhe id={parts[0]} />
  return <GruposLista />
}

function GruposLista() {
  const { db, user } = useStore()
  const [tab, setTab] = useState('todos')
  const [suggest, setSuggest] = useState(false)
  const toggle = useToggleGrupo()

  const list = db.activities.filter((c) => (tab === 'todos' ? true : tab === 'ativos' ? grupoAtivo(c) : !grupoAtivo(c)))

  return (
    <>
      <PageHeader
        overline="Convivência"
        title="Grupos"
        lead="Grupos criados pelos moradores, em casa ou nos espaços do condomínio. Participe ou crie o seu."
        actions={
          <Button variant="gold" icon={Plus} onClick={() => setSuggest(true)}>
            Criar um grupo
          </Button>
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'todos', label: 'Todos', count: db.activities.length },
          { id: 'ativos', label: 'Acontecendo', count: db.activities.filter(grupoAtivo).length },
          { id: 'formando', label: 'Em formação', count: db.activities.filter((c) => !grupoAtivo(c)).length },
        ]}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((c, i) => {
          const inside = c.inscritos.includes(user.id)
          const ativo = grupoAtivo(c)
          const full = Boolean(c.vagas) && c.inscritos.length >= c.vagas
          const falta = c.minimo ? c.minimo - c.inscritos.length : 0
          const org = c.organizadorId && personById(db, c.organizadorId)
          return (
            <motion.div key={c.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04, duration: 0.45, ease: EASE.out }}>
              <Card className={cx('flex h-full flex-col', inside && 'ring-2 ring-gold-400')}>
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="blue">{c.categoria}</Badge>
                  {inside ? <Badge tone="green">Você participa</Badge> : !ativo && <Badge tone="gold">Em formação</Badge>}
                </div>

                <a href={href(`morador/atividades/${c.id}`)} className="display mt-3 block text-[1.25rem] leading-[1.1] text-ink-900 hover:text-brand-700">
                  {c.titulo}
                </a>
                {c.descricao && <p className="mt-1.5 text-[0.84rem] text-ink-600">{c.descricao}</p>}

                <ul className="mt-3 space-y-1.5 text-[0.8rem] text-ink-700">
                  <li className="flex items-start gap-2">
                    {c.onde === 'casa' ? <Home size={14} className="mt-0.5 shrink-0 text-brand-600" /> : <MapPin size={14} className="mt-0.5 shrink-0 text-brand-600" />}
                    {c.local}
                  </li>
                  <li className="flex items-start gap-2">
                    <Clock3 size={14} className="mt-0.5 shrink-0 text-brand-600" />
                    {c.quando}
                  </li>
                  <li className="flex items-start gap-2">
                    <Wallet size={14} className="mt-0.5 shrink-0 text-brand-600" />
                    <span className={c.custo ? '' : 'font-semibold text-brand-700'}>{custoLabel(c)}</span>
                  </li>
                </ul>

                <div className="mt-4 flex-1">
                  <div className="mb-1 flex justify-between gap-2 text-[0.75rem] text-ink-500">
                    <span className="flex items-center gap-1">
                      <Users size={13} /> {c.inscritos.length} {c.inscritos.length === 1 ? 'participante' : 'participantes'}
                    </span>
                    <span>{ativo ? (c.vagas ? `${c.vagas - c.inscritos.length} vagas` : '') : `faltam ${falta} para começar`}</span>
                  </div>
                  <Progress value={ativo ? (c.vagas ? (c.inscritos.length / c.vagas) * 100 : 100) : (c.inscritos.length / c.minimo) * 100} tone={ativo ? 'brand' : 'gold'} />
                  {c.minimo > 0 && <p className="mt-1 text-[0.72rem] text-ink-500">Mínimo de {c.minimo} pessoas para começar</p>}
                </div>

                {org && <p className="mt-3 text-[0.72rem] text-ink-500">Criado por {org.id === user.id ? 'você' : org.nome}</p>}

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button variant="outline" to={`morador/atividades/${c.id}`}>
                    Ver detalhes
                  </Button>
                  <Button variant={inside ? 'outline' : 'gold'} disabled={!inside && full} onClick={() => toggle(c)}>
                    {inside ? 'Sair' : full ? 'Lotado' : 'Participar'}
                  </Button>
                </div>
              </Card>
            </motion.div>
          )
        })}
      </div>

      {suggest && <SuggestModal onClose={() => setSuggest(false)} />}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Página do grupo                                                     */
/* ------------------------------------------------------------------ */

function GrupoDetalhe({ id }) {
  const { db, user } = useStore()
  const toggle = useToggleGrupo()
  const c = db.activities.find((x) => x.id === id)

  if (!c)
    return (
      <>
        <PageHeader back="morador/atividades" overline="Grupos" title="Grupo não encontrado" />
        <Empty icon={Users} title="Este grupo não existe mais" text="Ele pode ter sido encerrado. Veja os outros grupos do condomínio." action={<Button to="morador/atividades">Ver grupos</Button>} />
      </>
    )

  const inside = c.inscritos.includes(user.id)
  const ativo = grupoAtivo(c)
  const full = Boolean(c.vagas) && c.inscritos.length >= c.vagas
  const falta = c.minimo ? c.minimo - c.inscritos.length : 0
  const org = c.organizadorId && personById(db, c.organizadorId)
  const membros = c.inscritos.map((pid) => personById(db, pid)).filter(Boolean)

  const info = [
    { icon: c.onde === 'casa' ? Home : MapPin, label: c.onde === 'casa' ? 'Na casa de um morador' : 'Onde', value: c.local },
    { icon: Clock3, label: 'Quando', value: c.quando },
    { icon: Wallet, label: 'Quanto custa', value: custoLabel(c), strong: !c.custo },
    { icon: UserRound, label: 'Responsável', value: c.responsavel || (org && org.nome) || 'Administração' },
    c.criadoEm && { icon: CalendarDays, label: 'Criado em', value: fmtDate(c.criadoEm) },
  ].filter(Boolean)

  return (
    <>
      <PageHeader
        back="morador/atividades"
        overline={c.categoria}
        title={c.titulo}
        lead={c.descricao}
        actions={
          <Button variant={inside ? 'outline' : 'gold'} disabled={!inside && full} onClick={() => toggle(c)}>
            {inside ? 'Sair do grupo' : full ? 'Lotado' : 'Quero participar'}
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {inside && <Badge tone="green">Você participa</Badge>}
        <Badge tone={ativo ? 'blue' : 'gold'}>{ativo ? 'Acontecendo' : 'Em formação'}</Badge>
        {full && <Badge tone="gray">Sem vagas</Badge>}
      </div>

      <Card className="mb-4">
        <p className="mb-2 flex items-center gap-2 text-[0.68rem] font-bold tracking-[0.22em] text-brand-700 uppercase">
          <FileText size={14} /> Sobre o grupo
        </p>
        {(c.sobre || c.descricao || 'O organizador ainda não escreveu uma descrição.').split(/\n+/).map((par, k) => (
          <p key={k} className="mt-2 max-w-3xl text-[0.95rem] leading-relaxed text-ink-700 first:mt-0">
            {par}
          </p>
        ))}
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.15fr]">
        <Card>
          <p className="mb-3 text-[0.68rem] font-bold tracking-[0.22em] text-brand-700 uppercase">Como funciona</p>
          <dl className="space-y-3.5">
            {info.map((it) => (
              <div key={it.label} className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700">
                  <it.icon size={17} />
                </span>
                <div className="min-w-0">
                  <dt className="text-[0.74rem] text-ink-500">{it.label}</dt>
                  <dd className={cx('text-[0.92rem] text-ink-900', it.strong ? 'font-bold text-brand-700' : 'font-semibold')}>{it.value}</dd>
                </div>
              </div>
            ))}
          </dl>
          {org && <p className="mt-4 border-t border-paper-200 pt-3 text-[0.78rem] text-ink-500">Grupo criado por {org.id === user.id ? 'você' : org.nome}.</p>}
        </Card>

        <Card>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-[0.68rem] font-bold tracking-[0.22em] text-brand-700 uppercase">Participantes</p>
            <p className="text-[0.8rem] text-ink-500">
              {c.inscritos.length}
              {c.vagas ? ` de ${c.vagas} vagas` : ''}
            </p>
          </div>
          <Progress className="mt-3" value={ativo ? (c.vagas ? (c.inscritos.length / c.vagas) * 100 : 100) : (c.inscritos.length / c.minimo) * 100} tone={ativo ? 'brand' : 'gold'} />
          {ativo ? (
            <Notice tone="green" className="mt-3">O grupo já tem gente suficiente e está acontecendo.</Notice>
          ) : (
            <Notice tone="gold" className="mt-3">
              Faltam <b>{falta}</b> {falta === 1 ? 'pessoa' : 'pessoas'} para começar (mínimo de {c.minimo}). Quando completar, o grupo começa e o organizador é avisado.
            </Notice>
          )}

          {membros.length === 0 ? (
            <p className="mt-4 text-[0.86rem] text-ink-500">Ninguém entrou ainda. Seja o primeiro!</p>
          ) : (
            <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {membros.map((m) => (
                <li key={m.id} className="flex items-center gap-2.5">
                  <Avatar name={m.nome} photo={m.foto} size={34} />
                  <span className="min-w-0 truncate text-[0.86rem] text-ink-800">
                    {m.id === user.id ? 'Você' : m.nome}
                    {m.id === c.organizadorId && <span className="ml-1.5 text-[0.7rem] font-semibold text-brand-700">organizador</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <a href={href('morador/atividades')} className="mt-6 inline-flex items-center gap-1 text-[0.86rem] font-semibold text-brand-700 hover:underline">
        Ver todos os grupos <ChevronRight size={16} />
      </a>
    </>
  )
}

function SuggestModal({ onClose }) {
  const { db, user, mutate, toast } = useStore()
  const unit = unitById(db, user.unitId)
  const [f, setF] = useState({ titulo: '', categoria: 'Cultura', descricao: '', sobre: '', onde: 'casa', area: 'Salão do clube', quando: '', pago: false, custo: '', custoInfo: 'por mês', minimo: 5, vagas: '' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const espacos = ['Salão do clube', ...db.areas.filter((a) => a.ativo && a.nome !== 'Salão de festas').map((a) => a.nome)]

  const submit = (e) => {
    e.preventDefault()
    const local = f.onde === 'casa' ? `Casa de ${user.nome.split(' ')[0]} · ${unitLabel(unit)}` : f.area
    mutate(
      (d) => {
        d.activities.unshift({
          id: uid('at'), titulo: f.titulo, categoria: f.categoria, descricao: f.descricao, sobre: f.sobre, onde: f.onde === 'casa' ? 'casa' : f.area === 'Salão do clube' ? 'salao' : 'area',
          local, quando: f.quando, custo: f.pago ? Number(f.custo) || 0 : 0, custoInfo: f.pago ? f.custoInfo : '', minimo: Number(f.minimo) || 0,
          vagas: Number(f.vagas) || 0, inscritos: [user.id], responsavel: user.nome, organizadorId: user.id, criadoEm: new Date().toISOString(),
        })
        pushNotification(d, 'admin', 'Novo grupo criado', `${f.titulo} · por ${user.nome}`, 'admin/atividades')
      },
      { acao: 'Criou um grupo', alvo: f.titulo },
    )
    toast('Grupo publicado! Agora é só chamar os vizinhos.')
    onClose()
  }

  const opt = (on) => cx('flex-1 rounded-xl px-3 py-2.5 text-[0.84rem] font-semibold ring-1 ring-inset', on ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-ink-700 ring-paper-300 hover:bg-paper-100')

  return (
    <Modal
      open
      onClose={onClose}
      title="Criar um grupo"
      wide
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="gold" type="submit" form="form-grupo">
            Publicar grupo
          </Button>
        </>
      }
    >
      <form id="form-grupo" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome do grupo" className="sm:col-span-2">
          <Input value={f.titulo} onChange={set('titulo')} required placeholder="Ex.: Clube do livro" />
        </Field>
        <Field label="Categoria">
          <Select value={f.categoria} onChange={set('categoria')} options={CATEGORIAS} />
        </Field>
        <Field label="Quando">
          <Input value={f.quando} onChange={set('quando')} required placeholder="Ex.: Sextas · 19h" />
        </Field>
        <Field label="Resumo" optional className="sm:col-span-2" hint="Uma frase que aparece no card do grupo">
          <Input value={f.descricao} onChange={set('descricao')} placeholder="Ex.: Um livro por mês e um café para conversar sobre ele" />
        </Field>
        <Field label="Descrição do grupo" optional className="sm:col-span-2" hint="Conte como funciona, para quem é e o que levar">
          <Textarea rows={4} value={f.sobre} onChange={set('sobre')} placeholder="Ex.: Nos encontramos uma vez por mês para conversar sobre o livro escolhido pelo grupo..." />
        </Field>

        <div className="sm:col-span-2">
          <span className="mb-1.5 block text-[0.8rem] font-semibold text-ink-700">Onde vai acontecer</span>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" className={opt(f.onde === 'casa')} onClick={() => setF({ ...f, onde: 'casa' })} aria-pressed={f.onde === 'casa'}>
              Na minha casa
            </button>
            <button type="button" className={opt(f.onde === 'espaco')} onClick={() => setF({ ...f, onde: 'espaco' })} aria-pressed={f.onde === 'espaco'}>
              Num espaço do condomínio
            </button>
          </div>
          {f.onde === 'espaco' ? (
            <div className="mt-2">
              <Select value={f.area} onChange={set('area')} options={espacos} aria-label="Espaço" />
            </div>
          ) : (
            <p className="mt-1.5 text-[0.76rem] text-ink-500">Aparece como "Casa de {user.nome.split(' ')[0]} · {unitLabel(unit)}".</p>
          )}
        </div>

        <div className="sm:col-span-2">
          <span className="mb-1.5 block text-[0.8rem] font-semibold text-ink-700">Tem custo?</span>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" className={opt(!f.pago)} onClick={() => setF({ ...f, pago: false })} aria-pressed={!f.pago}>
              Gratuito
            </button>
            <button type="button" className={opt(f.pago)} onClick={() => setF({ ...f, pago: true })} aria-pressed={f.pago}>
              Tem custo
            </button>
          </div>
          {f.pago && (
            <div className="mt-2 grid grid-cols-[120px_1fr] gap-2">
              <Input type="number" min={1} value={f.custo} onChange={set('custo')} placeholder="R$" required aria-label="Valor em reais" />
              <Input value={f.custoInfo} onChange={set('custoInfo')} placeholder="por mês, pago ao professor…" aria-label="Detalhe do custo" />
            </div>
          )}
        </div>

        <Field label="Mínimo para começar" hint="O grupo só começa quando atingir esse número.">
          <Input type="number" min={1} value={f.minimo} onChange={set('minimo')} required />
        </Field>
        <Field label="Máximo de participantes" optional>
          <Input type="number" min={1} value={f.vagas} onChange={set('vagas')} placeholder="Sem limite" />
        </Field>

        <Notice className="sm:col-span-2">Você entra como primeiro participante. Os vizinhos veem o grupo na hora e podem participar.</Notice>
      </form>
    </Modal>
  )
}
