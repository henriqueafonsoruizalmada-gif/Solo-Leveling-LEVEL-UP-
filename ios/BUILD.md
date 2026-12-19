# Compilação iOS

O projeto Xcode é gerado a partir de ios/project.yml com XcodeGen. O arquivo .xcodeproj gerado não precisa ser versionado.

## Validação automática

O workflow .github/workflows/ios-build.yml pode executar em push, pull request ou manualmente pela aba Actions. Ele instala XcodeGen em um runner macOS, gera o projeto e tenta compilar app e extensão para simulador iOS sem assinatura.

## O que esta etapa implementa

- Persistência da seleção FamilyControls no App Group compartilhado.
- Ativação manual dos bloqueios com ManagedSettings.
- Agendamento de intervalo DeviceActivity para uma liberação nativa já validada.
- Extensão DeviceActivityMonitor para reaplicar os bloqueios ao fim do intervalo.
- Reconciliação do estado salvo quando o app é aberto novamente.

## Limites e segurança

- A compilação para simulador não equivale a instalar ou testar no iPhone.
- O entitlement Family Controls está declarado, mas aprovação Apple e assinatura apropriada ainda são necessárias para distribuição e uso real.
- O validador nativo de XP/recompensas e a ponte com o PWA ainda não foram implementados. A função de liberação temporária não deve ser chamada por JavaScript.
- Nenhum arquivo do PWA ou a chave localStorage levelup-local-v2 é alterado.
- Não coloque certificados, chaves privadas, perfis de provisionamento ou senhas no repositório.
