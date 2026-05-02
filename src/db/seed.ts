import { and, eq, sql } from 'drizzle-orm'

import { db } from './client'
import { positions, techniques } from './schema'

type SeedPosition = {
  name: string
  side: 'top' | 'bottom' | 'neutral'
  description?: string
}

type SeedSubmission = {
  name: string
  category: 'choke' | 'armlock' | 'leglock' | 'other'
  allowedFromBelt: 'white' | 'blue' | 'purple' | 'brown' | 'black'
  description?: string
}

type SeedTechnique = {
  name: string
  description?: string
}

// Posições canônicas do BJJ — nomenclatura espelhada em .plans/finalizacoes.md.
const SEED_POSITIONS: ReadonlyArray<SeedPosition> = [
  // Guardas
  { name: 'Guarda fechada (closed guard)', side: 'bottom' },
  { name: 'Guarda fechada (closed guard)', side: 'top' },
  {
    name: 'Guarda aberta (open guard)',
    side: 'bottom',
    description:
      'Pés no quadril ou bíceps do oponente, sem cruzar. Termo guarda-chuva para variações como spider, lasso, etc.',
  },
  {
    name: 'Guarda aranha (spider guard)',
    side: 'bottom',
    description: 'Pegadas nas mangas com os pés nos bíceps.',
  },
  {
    name: 'Guarda lasso',
    side: 'bottom',
    description:
      'Variação de spider em que a perna passa por dentro do braço do oponente como um laço.',
  },
  {
    name: 'Guarda borboleta / mariposa (butterfly)',
    side: 'bottom',
    description: 'Pés como ganchos por dentro das coxas do oponente.',
  },
  {
    name: 'Guarda De La Riva',
    side: 'bottom',
    description: 'Um gancho circula a perna do oponente por fora.',
  },
  { name: 'Guarda profunda (deep half guard)', side: 'bottom' },
  { name: 'X-guard', side: 'bottom' },
  { name: 'Meia-guarda (half guard)', side: 'bottom' },
  { name: 'Meia-guarda (half guard)', side: 'top' },

  // Guardas de lapela (sistemas modernos baseados em controle de lapela)
  {
    name: 'Worm guard',
    side: 'bottom',
    description:
      'Sistema desenvolvido por Keenan Cornelius. Usa a lapela do oponente para circular a perna dele, criando uma conexão difícil de romper.',
  },
  {
    name: 'Squid guard',
    side: 'bottom',
    description:
      'Variação da worm guard onde a lapela é passada por cima da perna e sob o braço do oponente.',
  },
  {
    name: 'Gubber guard / Polish wormrider',
    side: 'bottom',
    description:
      'Sistema de controle de lapela com o oponente em posição de joelhos ou sentado.',
  },
  {
    name: 'Guarda de lapela paralela/cruzada',
    side: 'bottom',
    description:
      'Currículo avançado (faixa marrom). Controle da lapela por baixo da coxa do adversário para facilitar raspagens.',
  },

  // Controles superiores
  { name: 'Montada (mount)', side: 'top' },
  { name: 'Montada (mount)', side: 'bottom' },
  {
    name: 'Pegada pelas costas (back control)',
    side: 'top',
    description: 'Atacando as costas com os dois ganchos por dentro das coxas.',
  },
  {
    name: 'Pegada pelas costas (back control)',
    side: 'bottom',
    description: 'Defendendo o ataque pelas costas.',
  },
  {
    name: 'Controle lateral / 100 kg (side control)',
    side: 'top',
  },
  {
    name: 'Controle lateral / 100 kg (side control)',
    side: 'bottom',
  },
  { name: 'Joelho na barriga (knee on belly)', side: 'top' },
  { name: 'Norte-sul (north-south)', side: 'top' },

  // Posições neutras
  { name: 'Tartaruga (turtle)', side: 'neutral' },
  { name: 'Em pé / clinch', side: 'neutral' },
  { name: '50/50', side: 'neutral' },
]

// Finalizações — nomenclatura PT espelhada em .plans/finalizacoes.md, com
// allowed_from_belt calibrado contra extra/rules.md (IBJJF Adult, Gi exceto onde
// indicado). Notas capturam ressalvas (Gi vs No-Gi, restrições de rotação).
const SEED_SUBMISSIONS: ReadonlyArray<SeedSubmission> = [
  // ---- estrangulamentos ----
  {
    name: 'Mata-leão (rear naked choke)',
    category: 'choke',
    allowedFromBelt: 'white',
  },
  {
    name: 'Triângulo (triangle)',
    category: 'choke',
    allowedFromBelt: 'white',
    description:
      'Puxar a cabeça do oponente para baixo é proibido em faixas iniciantes e categorias infantis (aumenta pressão cervical).',
  },
  {
    name: 'Estrangulamento de lapela (collar choke)',
    category: 'choke',
    allowedFromBelt: 'white',
    description:
      'Termo genérico para estrangulamentos que usam a lapela do kimono como ferramenta principal. Inclui variações como cruzado, arco e flecha, baseball choke, loop choke, brabo choke, cachecol, ninja choke, gola rodada, canto choke, entre outras. Use as anotações para detalhar a variação específica passada ou aplicada.',
  },
  {
    name: 'Cruzado (cross collar choke)',
    category: 'choke',
    allowedFromBelt: 'white',
  },
  {
    name: 'Katagatame (estrangulamento de braço / arm triangle)',
    category: 'choke',
    allowedFromBelt: 'white',
    description: 'Triângulo de braço feito da lateral ou da montada.',
  },
  {
    name: 'Ezequiel',
    category: 'choke',
    allowedFromBelt: 'white',
    description: 'Padrão no Gi (com manga).',
  },
  {
    name: 'Arco e flecha (bow and arrow)',
    category: 'choke',
    allowedFromBelt: 'white',
    description:
      'Estrangulamento de lapela aplicado das costas. Uma mão segura a lapela cruzada do oponente e a outra domina a calça/perna, criando tensão similar à de um arco sendo puxado.',
  },
  {
    name: 'Estrangulamento de relógio (clock choke)',
    category: 'choke',
    allowedFromBelt: 'white',
    description: 'Aplicado sobre o oponente em quatro apoios (turtle).',
  },
  {
    name: 'Baseball choke',
    category: 'choke',
    allowedFromBelt: 'white',
    description:
      'Estrangulamento de lapela. As mãos seguram a lapela como um taco de baseball. Aplicado da montada, joelho na barriga ou por baixo (contra-ataque).',
  },
  {
    name: 'Estrangulamento rodado (loop choke)',
    category: 'choke',
    allowedFromBelt: 'white',
    description:
      'Estrangulamento de lapela. A lapela cria um "laço" ao redor do pescoço, frequentemente quando o oponente tenta queda ou está na meia-guarda.',
  },
  {
    name: 'Brabo choke (Gi)',
    category: 'choke',
    allowedFromBelt: 'white',
    description:
      'Variação Gi do D’Arce. A lapela do oponente é aberta e passa por trás do pescoço dele, controlada com a mão oposta para travar ombro e pescoço.',
  },
  {
    name: 'Cachecol (ninja choke)',
    category: 'choke',
    allowedFromBelt: 'white',
    description:
      'Estrangulamento de lapela. A lapela própria ou do oponente passa por baixo da axila e ao redor do pescoço, geralmente do controle lateral ou norte-sul.',
  },
  {
    name: 'Canto choke',
    category: 'choke',
    allowedFromBelt: 'white',
    description:
      'Estrangulamento de lapela rápido em transições de passagem de guarda.',
  },
  {
    name: 'Gola rodada',
    category: 'choke',
    allowedFromBelt: 'white',
    description:
      'Estrangulamento de lapela com giro do corpo para aumentar pressão. Comum em exames de faixa, como na roxa.',
  },
  {
    name: 'Guilhotina (guillotine)',
    category: 'choke',
    allowedFromBelt: 'white',
    description:
      'Algumas federações restringem a guilhotina dentro da guarda fechada do atacante, pelo risco de estiramento cervical.',
  },

  // ---- chaves de braço / ombro ----
  {
    name: 'Armlock / chave de braço',
    category: 'armlock',
    allowedFromBelt: 'white',
  },
  { name: 'Kimura', category: 'armlock', allowedFromBelt: 'white' },
  { name: 'Americana', category: 'armlock', allowedFromBelt: 'white' },
  {
    name: 'Omoplata',
    category: 'armlock',
    allowedFromBelt: 'white',
    description: 'Técnica de ombro com as pernas, legal desde a faixa branca.',
  },
  {
    name: 'Mão de vaca (wristlock)',
    category: 'armlock',
    allowedFromBelt: 'blue',
    description:
      'IBJJF: legal a partir da faixa azul. Proibida na branca e em categorias infantis/juvenis.',
  },
  {
    name: 'Bicep slicer',
    category: 'armlock',
    allowedFromBelt: 'brown',
    description:
      'Apenas faixa marrom/preta (Gi e No-Gi adulto). Proibida em azul e roxa.',
  },

  // ---- chaves de perna ----
  {
    name: 'Chave de pé reta / botinha (straight foot lock)',
    category: 'leglock',
    allowedFromBelt: 'white',
    description:
      'Branca a roxa: girar apenas para o lado oposto ao pé atacado. Marrom/preta (Gi e Master no No-Gi): permitido girar para ambos os lados (regra IBJJF atualizada em 2024).',
  },
  {
    name: 'Chave de joelho (kneebar)',
    category: 'leglock',
    allowedFromBelt: 'brown',
    description: 'IBJJF: apenas faixa marrom/preta.',
  },
  {
    name: 'Mata-leão no pé (toe hold)',
    category: 'leglock',
    allowedFromBelt: 'brown',
    description: 'IBJJF: apenas faixa marrom/preta.',
  },
  {
    name: 'Chave de calcanhar (heel hook)',
    category: 'leglock',
    allowedFromBelt: 'brown',
    description:
      'IBJJF (desde 2021): apenas No-Gi adulto, faixa marrom/preta. Proibida em qualquer faixa no Gi e em categorias Master (30+).',
  },
  {
    name: 'Calf slicer',
    category: 'leglock',
    allowedFromBelt: 'brown',
    description: 'Apenas faixa marrom/preta (Gi e No-Gi adulto).',
  },
]

const SEED_TECHNIQUES: ReadonlyArray<SeedTechnique> = [
  {
    name: 'Raspagem (sweep)',
    description:
      'Técnica de inversão: o atleta que está por baixo usa alavancas, desequilíbrio ou momentum para reverter a posição e passar a estar por cima. Termo guarda-chuva para variações como raspagem de tesoura, raspagem de mariposa, sit-up sweep, tripod sweep, entre outras. Use as anotações para detalhar a variação específica passada ou trabalhada.',
  },
]

async function main() {
  console.log(`Upserting ${SEED_POSITIONS.length} positions...`)
  for (const p of SEED_POSITIONS) {
    await db
      .insert(positions)
      .values({ name: p.name, side: p.side, description: p.description, isSeed: true })
      .onConflictDoUpdate({
        target: [positions.name, positions.side],
        set: {
          description: sql`excluded.description`,
          updatedAt: new Date(),
        },
      })
  }

  console.log(`Upserting ${SEED_SUBMISSIONS.length} submissions...`)
  for (const s of SEED_SUBMISSIONS) {
    await db
      .insert(techniques)
      .values({
        name: s.name,
        kind: 'submission',
        category: s.category,
        allowedFromBelt: s.allowedFromBelt,
        description: s.description,
        isSeed: true,
      })
      .onConflictDoUpdate({
        target: techniques.name,
        targetWhere: sql`${techniques.kind} = 'submission'`,
        set: {
          category: sql`excluded.category`,
          allowedFromBelt: sql`excluded.allowed_from_belt`,
          description: sql`excluded.description`,
          updatedAt: new Date(),
        },
      })
  }

  console.log(`Upserting ${SEED_TECHNIQUES.length} techniques...`)
  for (const t of SEED_TECHNIQUES) {
    const [existing] = await db
      .select({ id: techniques.id })
      .from(techniques)
      .where(
        and(
          eq(techniques.name, t.name),
          eq(techniques.kind, 'technique'),
          eq(techniques.isSeed, true),
        ),
      )
      .limit(1)
    if (existing) {
      await db
        .update(techniques)
        .set({ description: t.description ?? null, updatedAt: new Date() })
        .where(eq(techniques.id, existing.id))
    } else {
      await db.insert(techniques).values({
        name: t.name,
        kind: 'technique',
        description: t.description,
        isSeed: true,
      })
    }
  }

  console.log('✓ Seed complete.')
}

main().catch((err) => {
  console.error('Seed failed:', err)
  process.exit(1)
})
