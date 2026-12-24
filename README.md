# Cabral Games Collection

Tracker pessoal de consoles: catálogo, cotações, compras e projetos de parede.
Next.js na Vercel, dados no Neon Postgres.

## Configurar

Defina na Vercel (Settings → Environment Variables) e refaça o deploy:

| Variável | Para quê |
| --- | --- |
| `DATABASE_URL` | Conexão do Neon. Sem ela nada é gravado. As tabelas são criadas sozinhas. |
| `SITE_PASSWORD` | Senha de acesso. Sem ela o site fica visível a todos e a gravação em produção é bloqueada. |

Se algo não salvar, abra `/api/health`: diz se o banco e a senha estão configurados.

## Desenvolver

```
npm install
npm run dev
npm run lint && npm run typecheck && npm test
```

Os testes usam um Postgres em memória; não tocam no banco real.

## Mexer no catálogo

O catálogo fica em `src/data/consoles.ts`. Compras e marcas guardam a **posição**
do item em `acc`, então só acrescente itens no fim da lista. Se dividir uma ficha
em modelos, registre o id antigo em `src/lib/legacy.ts`: o site pergunta em qual
modelo ficam as compras antigas.

## Fotos dos consoles

O catálogo aceita uma foto por console em `public/consoles/<id>.jpg`, registrada
em `src/data/photos.json` com autor e licença. Para baixá-las do Wikimedia
Commons:

```
node --experimental-strip-types scripts/fetch-photos.ts
```

Enquanto uma foto não existe, o card desenha o formato físico do aparelho na cor
do fabricante. Veja `public/consoles/README.md` para detalhes de licença.
