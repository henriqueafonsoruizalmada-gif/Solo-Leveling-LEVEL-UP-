# LEVEL UP — base nativa iOS

Esta pasta inicia a integração nativa sem substituir o PWA existente.

- O projeto iOS é gerado por XcodeGen a partir de project.yml.
- O app solicita autorização Family Controls e permite selecionar apps/categorias.
- A seleção é persistida em App Group compartilhado com a extensão DeviceActivity.
- A proteção pode ser ativada manualmente; a extensão restaura os bloqueios quando um intervalo monitorado termina.
- A integração XP/recompensas ainda não está conectada; não há desbloqueio por resgate no fluxo do usuário.
- A autorização Family Controls para distribuição precisa ser aprovada pela Apple.

Consulte BUILD.md para compilação. O workflow do GitHub Actions tenta gerar o projeto e compilar para simulador iOS sem assinatura.

Próximas etapas: validar build, implementar validador nativo e ponte segura com o PWA, preservar localStorage levelup-local-v2, solicitar entitlement de distribuição e testar em iPhone físico.

Nunca armazene certificados, chaves privadas ou perfis de provisionamento no repositório.
