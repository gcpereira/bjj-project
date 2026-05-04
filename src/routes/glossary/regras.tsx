import { createFileRoute, redirect } from '@tanstack/react-router'

import { Card } from '../../components/ui/Card'
import { PageHeader, Shell } from '../../components/ui/Shell'
import { getCurrentSession } from '../../server/proposals'

type Severity = 'forbidden' | 'allowed' | 'note'

type Rule = {
  title: string
  detail: string
  severity?: Severity
}

type Section = {
  id: string
  title: string
  blurb: string
  accent: string
  rules: ReadonlyArray<Rule>
}

// Conteúdo derivado de:
//  - extra/rules.md (Tratado IBJJF/CBJJ 2024-2025)
//  - .plans/finalizacoes.md (Regras e Restrições de Lapela)
const SECTIONS: ReadonlyArray<Section> = [
  {
    id: 'universais',
    title: 'Faltas universais',
    blurb:
      'Proibições absolutas em todas as faixas, idades e modalidades. Resultam em desclassificação imediata.',
    accent: 'from-rose-500/40 to-transparent',
    rules: [
      {
        title: 'Bate-estaca (slam)',
        detail:
          'Elevar o oponente na guarda ou em finalização e arremessá-lo violentamente. Força axial severa na coluna. Diferente de uma queda projetada (Uchi Mata, suplex bem executado), o slam é solo→ar.',
        severity: 'forbidden',
      },
      {
        title: 'Manipulação de dedos individuais',
        detail:
          'Atacar dedos isolados (mãos ou pés). Pegada legal exige no mínimo 3–4 dedos simultaneamente para distribuir a pressão.',
        severity: 'forbidden',
      },
      {
        title: 'Orifícios e pele',
        detail:
          'Enfiar dedos em olhos/nariz/orelhas, agarrar a pele do oponente (beliscões).',
        severity: 'forbidden',
      },
      {
        title: 'Golpes traumáticos',
        detail:
          'Socos, cotoveladas, joelhadas, cabeçadas, chutes. A única pressão permitida é de contato constante (crossface, peso do corpo).',
        severity: 'forbidden',
      },
      {
        title: 'Conduta antidesportiva',
        detail:
          'Morder, puxar cabelo, linguagem abusiva contra adversário/árbitro/público.',
        severity: 'forbidden',
      },
    ],
  },
  {
    id: 'branca',
    title: 'Faixa branca',
    blurb:
      'Restrições máximas. Foco em estrangulamentos básicos (colares, triângulos) e chaves de braço antes de ataques mais complexos.',
    accent: 'from-neutral-200/40 to-transparent',
    rules: [
      {
        title: 'Chave de pulso (wrist lock)',
        detail: 'Ilegal em qualquer situação. Permitida a partir da faixa azul.',
        severity: 'forbidden',
      },
      {
        title: 'Salto na guarda (jump guard)',
        detail:
          'Ilegal se o oponente estiver em pé. Medida preventiva contra lesão de joelho (LCA) no defensor.',
        severity: 'forbidden',
      },
      {
        title: 'Chave de pé reta (botinha)',
        detail:
          'Permitida, mas com restrição: girar apenas para o lado oposto ao pé atacado.',
        severity: 'note',
      },
      {
        title: 'Estrangulamentos básicos',
        detail:
          'Mata-leão, cruzado, triângulo, ezequiel, guilhotina, katagatame, bow and arrow, baseball, loop, brabo, cachecol e demais lapelas — todos legais.',
        severity: 'allowed',
      },
      {
        title: 'Chaves de braço básicas',
        detail: 'Armlock, kimura, americana, omoplata — todos legais.',
        severity: 'allowed',
      },
    ],
  },
  {
    id: 'azul-roxa',
    title: 'Faixas azul e roxa',
    blurb:
      'Introdução à versatilidade. Wrist lock liberado; ataques de perna ainda restritos à chave de pé reta.',
    accent: 'from-blue-500/40 to-transparent',
    rules: [
      {
        title: 'Chave de pulso',
        detail: 'Permitida a partir da azul.',
        severity: 'allowed',
      },
      {
        title: 'Kneebar (chave de joelho)',
        detail:
          'Proibida na azul/roxa em torneios IBJJF. Algumas federações liberam na roxa, mas IBJJF reserva à marrom.',
        severity: 'forbidden',
      },
      {
        title: 'Toe hold (mata-leão no pé)',
        detail: 'Proibido até a marrom (IBJJF).',
        severity: 'forbidden',
      },
      {
        title: 'Bicep e calf slicer',
        detail:
          'Proibidos. Liberados apenas na marrom/preta (Gi e No-Gi adulto).',
        severity: 'forbidden',
      },
    ],
  },
  {
    id: 'marrom-preta',
    title: 'Faixas marrom e preta',
    blurb:
      'Jogo completo. Quase todas as submissões técnicas liberadas, com ressalvas importantes para Gi vs No-Gi e Master.',
    accent: 'from-amber-700/40 to-transparent',
    rules: [
      {
        title: 'Bicep / calf slicer',
        detail: 'Permitidos no Gi e No-Gi adulto.',
        severity: 'allowed',
      },
      {
        title: 'Heel hook (chave de calcanhar)',
        detail:
          'Desde 2021: permitido apenas no No-Gi adulto, marrom/preta. Proibido em qualquer faixa no Gi e em categorias Master (30+).',
        severity: 'note',
      },
      {
        title: 'Knee reaping (cruzada de perna)',
        detail:
          'Mesmo escopo do heel hook: No-Gi adulto, marrom/preta. Em divisões onde é proibido, finalização encaixada durante reaping = desclassificação imediata.',
        severity: 'note',
      },
      {
        title: 'Chave de pé reta — atualização 2024',
        detail:
          'Marrom/preta (Adulto e Master no Gi, Master no No-Gi) podem girar para ambos os lados ("rolling in"). Faixas branca a roxa mantêm restrição de girar apenas para o lado oposto.',
        severity: 'note',
      },
    ],
  },
  {
    id: 'cervical',
    title: 'Coluna cervical e pescoço',
    blurb:
      'Estrangulamento legal aplica pressão em carótidas/traquéia. Torção/alongamento das vértebras sem estrangulamento concomitante é ilegal.',
    accent: 'from-purple-500/40 to-transparent',
    rules: [
      {
        title: 'Triângulo puxando a cabeça',
        detail:
          'Proibido em faixas iniciantes e categorias infantis. Aumenta exponencialmente a pressão cervical.',
        severity: 'forbidden',
      },
      {
        title: 'Guilhotina dentro da guarda fechada',
        detail:
          'Algumas federações restringem para evitar estiramento excessivo do pescoço em atletas com pouca mobilidade.',
        severity: 'note',
      },
      {
        title: 'Can opener',
        detail:
          'Abrir a guarda puxando a cabeça do oponente. Chave de coluna pura — proibida universalmente.',
        severity: 'forbidden',
      },
      {
        title: 'Neck cranks em geral',
        detail:
          'Qualquer técnica que torça/alongue a cervical sem ser estrangulamento concomitante é ilegal em todas as faixas.',
        severity: 'forbidden',
      },
    ],
  },
  {
    id: 'lapela',
    title: 'Lapela e cinto (atualização 2024–2025)',
    blurb:
      'Limites para garantir que a lapela não seja usada apenas para travar a luta.',
    accent: 'from-emerald-500/40 to-transparent',
    rules: [
      {
        title: 'Regra da 50/50 com lapela',
        detail:
          'Atletas na guarda 50/50 que dominarem a lapela ou o cinto têm 20 segundos para progredir (raspar ou finalizar). Sem evolução, o árbitro pune por falta de combatividade.',
        severity: 'note',
      },
      {
        title: 'Proibição de "amarrar" membros',
        detail:
          'Usar lapela ou cinto para travar braço/perna do oponente impedindo-o de se mover, com objetivo de estancar a luta, é proibido.',
        severity: 'forbidden',
      },
      {
        title: 'Uso do cinto',
        detail:
          'Não pode usar o próprio cinto (se desamarrado) nem o do oponente para estrangular ou auxiliar finalização.',
        severity: 'forbidden',
      },
      {
        title: 'Pé na lapela',
        detail:
          'Ilegal colocar o pé por dentro da lapela/gola atrás do pescoço, ou colocar o pé na lapela sem ter pegada de mão para tração.',
        severity: 'forbidden',
      },
    ],
  },
  {
    id: 'menores',
    title: 'Categorias infantis e juvenis',
    blurb:
      'Lógica de preservação biológica: placas de crescimento ósseo ainda não fundidas. Restrições adicionais por idade.',
    accent: 'from-yellow-500/40 to-transparent',
    rules: [
      {
        title: '4 a 12 anos',
        detail:
          'Proibidos: chaves de pé (todas), chaves de joelho, wrist locks, ezequiel, omoplata, triângulo puxando a cabeça, bate-estaca, gravata técnica de frente.',
        severity: 'forbidden',
      },
      {
        title: '13 a 15 anos',
        detail:
          'Mesmas restrições da faixa 4–12, com exceções pontuais para alguns estrangulamentos dependendo do nível e tempo de prática.',
        severity: 'forbidden',
      },
      {
        title: '16 a 17 anos (juvenil)',
        detail:
          'Regras da faixa azul adulto, mas com veto total a chaves de perna (exceto chave de pé reta) e bicep/calf slicers. Tempo de luta fixo: 5 minutos.',
        severity: 'note',
      },
    ],
  },
]

const SEVERITY_STYLE: Record<Severity, { dot: string; label: string }> = {
  forbidden: {
    dot: 'bg-[color:var(--color-danger)]',
    label: 'Proibido',
  },
  allowed: {
    dot: 'bg-[color:var(--color-success)]',
    label: 'Permitido',
  },
  note: {
    dot: 'bg-[color:var(--color-warning)]',
    label: 'Atenção',
  },
}

export const Route = createFileRoute('/glossary/regras')({
  beforeLoad: async () => {
    const session = await getCurrentSession()
    if (!session) throw redirect({ to: '/sign-in' })
  },
  component: RulesPage,
})

function RulesPage() {
  return (
    <Shell nav>
      <div className="space-y-8">
        <PageHeader
          eyebrow="Glossário"
          title="Regras e restrições"
          description="Compilado IBJJF / CBJJ — biênio 2024-2025. Este resumo não substitui o livro de regras oficial."
          back={{ to: '/glossary', label: 'Glossário' }}
        />

        {/* Quick navigation */}
        <Card>
          <p className="label-eyebrow mb-3">Atalhos</p>
          <ul className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="block rounded-md border border-[color:var(--color-border)] px-3 py-2 transition-colors hover:border-[color:var(--color-border-strong)] hover:bg-[color:var(--color-surface-2)]"
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </Card>

        {SECTIONS.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className="space-y-3 scroll-mt-20"
          >
            <div className="space-y-2">
              <div
                className={`h-1 w-12 rounded-full bg-gradient-to-r ${section.accent}`}
                aria-hidden
              />
              <h2 className="text-xl font-bold tracking-tight">
                {section.title}
              </h2>
              <p className="text-sm text-[color:var(--color-text-muted)]">
                {section.blurb}
              </p>
            </div>

            <ul className="space-y-2">
              {section.rules.map((r) => {
                const sev = r.severity
                  ? SEVERITY_STYLE[r.severity]
                  : null
                return (
                  <li key={r.title}>
                    <Card>
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{r.title}</span>
                          {sev ? (
                            <span className="inline-flex items-center gap-1.5 rounded bg-[color:var(--color-surface-3)] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                              <span
                                className={`inline-block h-1.5 w-1.5 rounded-full ${sev.dot}`}
                                aria-hidden
                              />
                              {sev.label}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-sm text-[color:var(--color-text-muted)]">
                          {r.detail}
                        </p>
                      </div>
                    </Card>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}

        <p className="pt-4 text-xs text-[color:var(--color-text-subtle)]">
          Fontes: Manual IBJJF v6.0, atualizações suplementares 2024.
          Para detalhes oficiais, consulte ibjjf.com.
        </p>
      </div>
    </Shell>
  )
}
