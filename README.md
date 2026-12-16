# AGRO SL — PWA de gestão rural

## Publicar no GitHub Pages
1. Crie um repositório e envie TODOS estes arquivos (mantendo a pasta `icons/`) na raiz.
2. Settings > Pages > Branch `main` / pasta `/ (root)` > Save.
3. Abra o link `https://SEU-USUARIO.github.io/SEU-REPO/` no Chrome do Android > menu ⋮ > **Instalar app**.

## Ativar o Supabase (sincronização na nuvem)
1. Crie um projeto em supabase.com > SQL Editor > cole e execute `supabase.sql`.
2. Settings > API: copie **Project URL** e a chave **anon public**.
3. Cole em `config.js` (`url` e `key`) e envie de novo ao GitHub.
Sem isso o app já funciona e salva no aparelho (IndexedDB). Use Perfil (avatar) > Exportar backup.
