import { Request, Response, Router } from 'express';
import { AI_MODEL, AI_THINK } from '../../config/ai';
import { AiMessage, aiModels, aiStatus, deleteChat, getChat, listChats, saveChat, streamChat } from '../../services/ai';

const router = Router();
const PLACES = ['script', 'portfolio'];
const MAX_ID = 2 ** 31 - 1;
const idOf = (req: Request) => { const id = Number(req.params.id); return Number.isInteger(id) && id > 0 && id <= MAX_ID ? id : null; };
const isMessage = (m: any): m is AiMessage => ['system', 'user', 'assistant'].includes(m?.role) && typeof m.content === 'string';

router.get('/', async (req, res) => { res.json(await aiStatus()); });

router.get('/models', async (req, res) => {
    try {
        res.json(await aiModels());
    } catch {
        res.status(503).json({ error: 'Ollama is not running' });
    }
});

// body: { messages, model?, think? }. Another model than the one in .env is only for comparing them.
router.post('/chat', async (req, res) => {
    const { messages, model = AI_MODEL, think = AI_THINK } = req.body ?? {};
    if (!AI_MODEL) { res.status(404).json({ error: 'AI_MODEL is not set' }); return; }
    if (!Array.isArray(messages) || messages.length === 0 || !messages.every(isMessage) || typeof model !== 'string' || typeof think !== 'boolean') {
        res.status(400).json({ error: 'messages are missing' });
        return;
    }
    await streamChat(res, messages.map(({ role, content }) => ({ role, content })), model, think);
});

router.get('/chats', async (req, res) => { res.json(await listChats(String(req.query.place ?? 'script'))); });

router.get('/chats/:id', async (req, res) => {
    const id = idOf(req);
    const chat = id && await getChat(id);
    if (chat) res.json(chat); else res.status(404).json({ error: 'not found' });
});

const save = async (req: Request, res: Response) => {
    const { place, title, messages } = req.body ?? {};
    const id = req.params.id === undefined ? null : idOf(req);
    if (!(PLACES.includes(place) || /^company:[A-Z0-9]{12}$/.test(place)) || typeof title !== 'string' || !title.trim() || !Array.isArray(messages)) {
        res.status(400).json({ error: 'place, title or messages are missing' });
        return;
    }
    const saved = req.params.id !== undefined && id === null ? undefined : await saveChat(id, place, title.trim().slice(0, 100), messages);
    if (saved) res.json(saved); else res.status(404).json({ error: 'not found' });
};
router.post('/chats', save);
router.put('/chats/:id', save);

router.delete('/chats/:id', async (req, res) => {
    const id = idOf(req);
    if (id) await deleteChat(id);
    res.sendStatus(204);
});

export default router;
