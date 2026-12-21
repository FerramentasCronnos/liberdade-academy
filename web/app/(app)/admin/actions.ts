'use server';

import { revalidatePath } from 'next/cache';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { getUserId, isAdmin } from '@/lib/session';
import { notifyAccessWebhook } from '@/lib/access';
import { isPurchaseTier } from '@/lib/purchase-tier';
import { syncHotmart } from '@/lib/hotmart-sync';
import { syncAffiliateSales } from '@/lib/affiliate-sales';

/**
 * Ações da área administrativa.
 *
 * Toda função confere isAdmin no servidor. Esconder o botão na interface não
 * é proteção: sem esta checagem, qualquer membro logado poderia chamar a ação
 * direto e criar uma conta de admin.
 */
export type AdminState = { error?: string; ok?: string };

async function requireAdmin() {
  const userId = await getUserId();
  if (!userId || !(await isAdmin(userId))) return null;
  return userId;
}

export async function createMember(
  _prev: AdminState,
  formData: FormData,
): Promise<AdminState> {
  if (!(await requireAdmin())) return { error: 'Acceso restringido.' };

  const name = String(formData.get('name') || '').trim();
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const password = String(formData.get('password') || '');
  const admin = formData.get('isAdmin') === 'on';

  if (!email.includes('@')) return { error: 'Correo inválido.' };
  if (password.length < 6) return { error: 'La contraseña necesita al menos 6 caracteres.' };

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return { error: 'Ya existe una cuenta con este correo.' };

  await prisma.user.create({
    data: {
      name: name || email.split('@')[0],
      email,
      passwordHash: await bcrypt.hash(password, 10),
      isAdmin: admin,
      onboardingCompleted: true,
    },
  });
  await notifyAccessWebhook({ email, password, name: name || email.split('@')[0] });

  revalidatePath('/admin');
  return { ok: `Miembro ${email} creado.` };
}

export async function resetPassword(
  _prev: AdminState,
  formData: FormData,
): Promise<AdminState> {
  if (!(await requireAdmin())) return { error: 'Acceso restringido.' };

  const id = String(formData.get('id') || '');
  const password = String(formData.get('password') || '');
  if (password.length < 6) return { error: 'La contraseña necesita al menos 6 caracteres.' };

  await prisma.user.update({
    where: { id },
    data: { passwordHash: await bcrypt.hash(password, 10) },
  });

  revalidatePath('/admin');
  return { ok: 'Contraseña actualizada.' };
}

export async function toggleAdmin(formData: FormData) {
  const me = await requireAdmin();
  if (!me) return;

  const id = String(formData.get('id') || '');
  // impede tirar o próprio acesso e ficar sem nenhum admin
  if (!id || id === me) return;

  const user = await prisma.user.findUnique({ where: { id }, select: { isAdmin: true } });
  if (!user) return;

  await prisma.user.update({ where: { id }, data: { isAdmin: !user.isAdmin } });
  revalidatePath('/admin');
}

/**
 * Nível nas Bank Offers fixado à mão (quando a compra do upsell não chegou
 * pelo webhook/sync). 'auto' volta a calcular pelas compras.
 */
export async function setPurchaseTier(formData: FormData) {
  if (!(await requireAdmin())) return;
  const id = String(formData.get('id') || '');
  const tier = String(formData.get('tier') || 'auto');
  if (!id) return;
  await prisma.user.update({
    where: { id },
    data: { purchaseTierOverride: isPurchaseTier(tier) ? tier : null },
  });
  revalidatePath('/admin');
  revalidatePath('/catalogo');
}

/** Vendas de um membro fora da Hotmart, informadas à mão para o Ranking. Substitui o valor anterior; 0 apaga. */
export async function setManualSales(_prev: AdminState, formData: FormData): Promise<AdminState> {
  if (!(await requireAdmin())) return { error: 'Acceso restringido.' };

  // vem da lista como "Nombre <correo>"; o correo solo também serve
  const raw = String(formData.get('member') || '').trim();
  const email = (raw.match(/<([^<>]+)>$/)?.[1] ?? raw).trim().toLowerCase();
  const rawSales = String(formData.get('sales') ?? '').trim();
  const sales = Number(rawSales);
  if (!email.includes('@')) return { error: 'Elige a la persona de la lista (nombre y correo).' };
  if (!rawSales || !Number.isInteger(sales) || sales < 0 || sales > 100_000) {
    return { error: 'Escribe un número de ventas válido.' };
  }

  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
    select: { id: true, name: true },
  });
  if (!user) return { error: 'No hay ninguna cuenta con ese correo.' };

  await prisma.user.update({ where: { id: user.id }, data: { salesManual: sales } });
  revalidatePath('/admin');
  revalidatePath('/ranking');
  return { ok: sales ? `${user.name}: ${sales} ventas fuera de Hotmart guardadas.` : `${user.name}: dato manual borrado.` };
}

/** Refaz a sincronização da Hotmart dos últimos 12 meses (acessos e nível das Bank Offers). */
export async function syncHotmartPurchases(_prev: AdminState, _formData: FormData): Promise<AdminState> {
  if (!(await requireAdmin())) return { error: 'Acceso restringido.' };
  try {
    const r = await syncHotmart(365);
    // vendas de afiliado → Ranking (a venda é o que mais pontua)
    let ranking: string;
    try {
      const a = await syncAffiliateSales(365);
      ranking = ` Ranking: ${a.sales} ventas de afiliados, ${a.sellers} miembros con ventas${
        a.unmatched.length ? `; sin cuenta en el catálogo: ${a.unmatched.join(', ')}` : ''
      }.`;
    } catch (error) {
      ranking = ` Ranking: falló la lectura de comisiones (${error instanceof Error ? error.message : 'error'}).`;
    }
    revalidatePath('/admin');
    revalidatePath('/ranking');
    return {
      ok: `Hotmart: ${r.created.length} accesos nuevos, ${r.existing} ya existentes, ${r.purchasesRecorded} compras adicionales registradas, ${r.revoked.length} bloqueados.${ranking}`,
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Falló la sincronización.' };
  }
}

export async function deleteMember(formData: FormData) {
  const me = await requireAdmin();
  if (!me) return;

  const id = String(formData.get('id') || '');
  if (!id || id === me) return; // não deixa apagar a si mesma

  await prisma.user.delete({ where: { id } }).catch(() => undefined);
  revalidatePath('/admin');
}

/* ------------------------------------------------------- foto da recompensa */

export async function setRewardImage(
  _prev: AdminState,
  formData: FormData,
): Promise<AdminState> {
  if (!(await requireAdmin())) return { error: 'Acceso restringido.' };

  const id = String(formData.get('id') || '');
  const image = String(formData.get('image') || '').trim();
  if (!id) return { error: 'Recompensa inválida.' };

  await prisma.reward.update({ where: { id }, data: { image: image || null } });

  revalidatePath('/admin');
  revalidatePath('/recompensas');
  return { ok: 'Foto actualizada.' };
}

/* ------------------------------------------------------- base de conocimiento */

export async function uploadKnowledge(_prev: AdminState, formData: FormData): Promise<AdminState> {
  if (!(await requireAdmin())) return { error: 'Acceso restringido.' };

  const { isAssistant } = await import('@/lib/assistant');
  const { addDocument, extractText } = await import('@/lib/knowledge');

  const assistant = String(formData.get('assistant') || '');
  if (!isAssistant(assistant)) return { error: 'Elige el asistente.' };

  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) return { error: 'Elige un archivo (PDF, DOCX, TXT, MD, SRT o VTT).' };
  if (file.size > 8 * 1024 * 1024) return { error: 'Archivo mayor a 8 MB. Divide la clase en partes.' };

  const title = String(formData.get('title') || '').trim() || file.name.replace(/\.[^.]+$/, '');

  try {
    const text = await extractText(file);
    const result = await addDocument({ assistant, title, filename: file.name, text });
    revalidatePath('/admin');
    return { ok: `"${title}" agregado al asistente (${result.chunks} fragmentos).` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'No pude procesar el archivo.' };
  }
}

export async function deleteKnowledge(formData: FormData) {
  if (!(await requireAdmin())) return;
  const id = String(formData.get('id') || '');
  if (!id) return;
  await prisma.knowledgeDoc.delete({ where: { id } }).catch(() => undefined);
  revalidatePath('/admin');
}
