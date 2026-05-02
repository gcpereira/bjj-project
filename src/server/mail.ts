import { env } from '../env'

type SendArgs = {
  to: string
  subject: string
  text: string
}

export async function sendEmail({
  to,
  subject,
  text,
}: SendArgs): Promise<void> {
  if (!env.RESEND_API_KEY) {
    console.log('[mail/dev] To:', to)
    console.log('[mail/dev] Subject:', subject)
    console.log('[mail/dev] Body:\n' + text)
    return
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'BJJ Tracker <onboarding@resend.dev>',
      to,
      subject,
      text,
    }),
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '<no body>')
    throw new Error(`Resend send failed: ${response.status} ${detail}`)
  }
}

export function buildInviteEmail(args: {
  inviterName: string
  inviteUrl: string
}): { subject: string; text: string } {
  return {
    subject: `${args.inviterName} convidou você para o BJJ Tracker`,
    text:
      `${args.inviterName} convidou você para acompanhar o treino com eles no BJJ Tracker.\n\n` +
      `Clique no link abaixo para criar sua conta:\n${args.inviteUrl}\n\n` +
      `Esse link expira em 7 dias.`,
  }
}
