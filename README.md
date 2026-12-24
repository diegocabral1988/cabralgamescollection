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

As fotos vêm direto do Wikimedia Commons. `src/data/photos.json` guarda endereço,
autor e licença de cada uma, e a ficha do console mostra o crédito com link para
a página do arquivo. CC BY e CC BY-SA exigem esse crédito: não o remova.

Para trocar uma foto, mude o nome do arquivo em `scripts/update-photos.ts` e rode:

```
npm run photos
```

O script só aceita domínio público, CC0, CC BY e CC BY-SA. Console sem foto, ou
com foto que não carregou, aparece como desenho do formato físico. Hoje só o
Master System Evolution e o Mega Drive 3 estão sem foto.
