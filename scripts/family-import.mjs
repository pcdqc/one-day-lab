import * as fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { validateLibrary, publicationIdentity, versionedRow, resetChangedSourceChecks } from './family-library.mjs';
// Only library.json is authoritative. Publication is a disposable build output,
// so a rename commits the whole editable batch without multi-file partial writes.
export function importLibrary(input, target, io = fs) {
    const draft = JSON.parse(io.readFileSync(input, 'utf8'));
    const errors = validateLibrary(draft);
    if (errors.length)
        throw Error(errors.join('\n'));
    const lock = target + '.import-lock';
    const lockFd = io.openSync(lock, 'wx');
    const temp = target + '.tmp-' + randomUUID();
    try {
        const before = io.readFileSync(target, 'utf8');
        const current = JSON.parse(before);
        if (draft.revision !== current.revision)
            throw Error('草稿基于旧修订，请重新载入并合并修改');
        for (const old of current.questions) {
            const next = draft.questions.find(q => q.id === old.id);
            if (!next || next.runtimeId !== old.runtimeId || next.knowledgeId !== old.knowledgeId)
                throw Error(`不可删除或改写已有题目标识映射: ${old.id}`);
        }
        draft.status = 'draft';
        for (const kind of ['knowledge', 'scenarios', 'questions']) {
            const previous = new Map(current[kind].map(row => [row.id, row]));
            draft[kind] = draft[kind].map(row => versionedRow(row, previous.get(row.id)));
        }
        resetChangedSourceChecks(draft, current);
        draft.revision = current.revision + 1;
        draft.contentVersion = current.contentVersion;
        delete draft.approval;
        delete draft.review;
        if (publicationIdentity(draft) !== publicationIdentity(current))
            draft.contentVersion++;
        const finalErrors = validateLibrary(draft);
        if (finalErrors.length)
            throw Error(finalErrors.join('\n'));
        const fd = io.openSync(temp, 'wx', 0o600);
        try {
            io.writeFileSync(fd, JSON.stringify(draft, null, 2) + '\n');
            io.fsyncSync(fd);
        }
        finally {
            io.closeSync(fd);
        }
        if (io.readFileSync(target, 'utf8') !== before)
            throw Error('导入期间内容库已变化，原文件保留');
        io.renameSync(temp, target);
        return draft;
    }
    finally {
        if (io.existsSync(temp))
            io.unlinkSync(temp);
        io.closeSync(lockFd);
        io.unlinkSync(lock);
    }
}
