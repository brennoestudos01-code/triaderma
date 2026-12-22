# TRIADERMA-TO, versão 0.3 (coleta)

## Publicar e instalar
1. Crie uma conta no github.com e um repositório chamado `triaderma`.
2. Em "Add file > Upload files", envie index.html, app.js, jszip.min.js, sw.js, manifest.json e icon.svg.
3. Em Settings > Pages, escolha "Deploy from a branch", branch main, pasta /root.
4. Espere alguns minutos e abra o endereço mostrado, com internet.
5. Android (Chrome): menu > Adicionar à tela inicial. iPhone (Safari): Compartilhar > Adicionar à Tela de Início.
6. Abra pelo ícone, ative o modo avião e confirme que o app abre.

## Testar (sem pacientes)
1. Crie a senha e faça uma avaliação completa.
2. Teste foto escura e desfocada: devem ser recusadas.
3. Exporte e rode `python decifrar.py triaderma-cifrado.json` no computador.
4. Confira fotos e registros na pasta `dados`.

A pasta `dados` e o repositório NÃO podem receber dados de pacientes sem proteção: nunca envie `dados` ao GitHub.

## Antes de usar com pacientes
- Aprovação do CEP e autorização municipal.
- Alertas revisados por dermatologista, conforme protocolos do Ministério da Saúde.
- Limiares de qualidade ajustados com fotos reais.
- Cópia de segurança após cada dia de coleta.

Não há modelo de IA nesta versão.
