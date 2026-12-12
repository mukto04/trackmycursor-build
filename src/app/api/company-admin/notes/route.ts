import { NextResponse } from 'next/server';
import { requireAdminCompany } from '@/lib/company-admin';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export type NoteColorKey = 'default' | 'mint' | 'sky' | 'amber' | 'rose' | 'lavender';

export interface CompanyNote {
  id: string;
  title: string;
  contentHtml: string;
  color: NoteColorKey;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

const MAX_NOTES = 200;

function notesKey(companyId: string) {
  return `company_notes_${companyId}`;
}

function sanitizeNoteHtml(html: string): string {
  // Strip script/style/iframe tags and inline event handlers while keeping rich formatting tags
  return String(html || '')
    .replace(/<(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
    .slice(0, 50000);
}

async function getNotes(companyId: string): Promise<CompanyNote[]> {
  const setting = await prisma.setting.findUnique({ where: { key: notesKey(companyId) } });
  if (!setting?.value) return [];
  try {
    const parsed = JSON.parse(setting.value);
    return Array.isArray(parsed) ? (parsed as CompanyNote[]) : [];
  } catch {
    return [];
  }
}

async function saveNotes(companyId: string, notes: CompanyNote[]): Promise<void> {
  const trimmed = notes.slice(0, MAX_NOTES);
  await prisma.setting.upsert({
    where: { key: notesKey(companyId) },
    update: { value: JSON.stringify(trimmed) },
    create: { key: notesKey(companyId), value: JSON.stringify(trimmed) },
  });
}

export async function GET() {
  try {
    const company = await requireAdminCompany('/company-admin/notes');
    const notes = await getNotes(company.companyId);
    return NextResponse.json({ ok: true, notes });
  } catch (err) {
    console.error('[Notes] GET error:', err);
    return NextResponse.json({ error: 'Unauthorized or server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const company = await requireAdminCompany('/company-admin/notes');
    const body = (await req.json()) as {
      action?: 'create' | 'update' | 'delete' | 'toggle-pin';
      id?: string;
      title?: string;
      contentHtml?: string;
      color?: NoteColorKey;
      pinned?: boolean;
    };

    const action = body.action || 'create';
    const notes = await getNotes(company.companyId);
    const now = new Date().toISOString();

    if (action === 'create') {
      const title = String(body.title || '').trim().slice(0, 200);
      const contentHtml = sanitizeNoteHtml(body.contentHtml || '');
      if (!title && !contentHtml.replace(/<[^>]*>/g, '').trim()) {
        return NextResponse.json({ error: 'Note cannot be empty.' }, { status: 400 });
      }
      const newNote: CompanyNote = {
        id: `note_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        title: title || 'Untitled Note',
        contentHtml,
        color: body.color || 'default',
        pinned: Boolean(body.pinned),
        createdAt: now,
        updatedAt: now,
      };
      const next = [newNote, ...notes];
      await saveNotes(company.companyId, next);
      return NextResponse.json({ ok: true, note: newNote, notes: next }, { status: 201 });
    }

    const id = String(body.id || '').trim();
    const idx = notes.findIndex((n) => n.id === id);
    if (idx === -1) {
      return NextResponse.json({ error: 'Note not found' }, { status: 404 });
    }

    if (action === 'delete') {
      const next = notes.filter((n) => n.id !== id);
      await saveNotes(company.companyId, next);
      return NextResponse.json({ ok: true, notes: next });
    }

    if (action === 'toggle-pin') {
      notes[idx] = { ...notes[idx], pinned: !notes[idx].pinned, updatedAt: now };
      await saveNotes(company.companyId, notes);
      return NextResponse.json({ ok: true, note: notes[idx], notes });
    }

    // update
    notes[idx] = {
      ...notes[idx],
      title: body.title !== undefined ? String(body.title).trim().slice(0, 200) || 'Untitled Note' : notes[idx].title,
      contentHtml: body.contentHtml !== undefined ? sanitizeNoteHtml(body.contentHtml) : notes[idx].contentHtml,
      color: body.color ?? notes[idx].color,
      pinned: body.pinned !== undefined ? Boolean(body.pinned) : notes[idx].pinned,
      updatedAt: now,
    };
    await saveNotes(company.companyId, notes);
    return NextResponse.json({ ok: true, note: notes[idx], notes });
  } catch (err) {
    console.error('[Notes] POST error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
