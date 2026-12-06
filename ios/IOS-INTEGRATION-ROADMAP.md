# Integração PWA ↔ aplicativo nativo

## Checkup realizado em 2026-12-06

- O PWA atual persiste todo o progresso em `localStorage` (`levelup-local-v2`).
- O XP disponível é calculado no JavaScript a partir do histórico e dos resgates.
- As definições de missões e recompensas também são editáveis no PWA.
- Portanto, um payload JavaScript com XP, custo ou duração não é prova confiável de que uma missão foi concluída ou de que existe saldo suficiente.
- O código nativo já autoriza Family Controls, guarda seleção no App Group, aplica ManagedSettings e agenda DeviceActivity.
- A função nativa de liberação temporária ainda não tem um chamador validado.
- O PIN existe no Keychain, mas não faz parte do resgate de recompensa.
- A compilação para iOS Simulator passou; não há build assinado nem teste em iPhone físico.

## Etapa iniciada nesta branch

1. Hospedar o PWA existente dentro de WKWebView no app SwiftUI.
2. Restringir navegação superior ao host HTTPS oficial do GitHub Pages.
3. Criar um canal de mensagens nativo com allowlist de origem e frame principal.
4. Manter o canal fail-closed: mensagens web não podem remover shields nem chamar diretamente a API de liberação.
5. Preservar o PWA e a chave `levelup-local-v2` sem alterações.

## Bloqueio de segurança antes do resgate real

A próxima etapa deverá criar um ledger nativo de missões, XP e resgates. O nativo precisará verificar cada evento de conclusão e calcular o saldo por conta própria antes de chamar `beginValidatedRewardPeriod`. Não aceitar do JavaScript como autoridade: saldo XP, custo, duração, missão concluída, data de expiração ou PIN.

A integração só poderá ativar o desbloqueio automático depois de:
- definir e testar sincronização/migração sem apagar o armazenamento existente;
- validar duplicidade, XP negativo, alteração de relógio e resgate repetido;
- conectar PIN/fluxo de confiança à política de ativação e desativação;
- testar fim do período e restauração de shields com o app fechado;
- obter entitlement Family Controls aprovado pela Apple e validar em aparelho físico.

## Limites

A versão atual do PWA continua funcional. O bridge é apenas a fundação de comunicação; ainda não libera aplicativos. A compilação do simulador não equivale a instalação/distribuição no iPhone.
