# Checklist de assinatura e instalação iOS

Este documento separa o que já pode ser feito pelo GitHub do que depende de credenciais Apple e de um dispositivo físico.

## Situação atual

- O workflow `.github/workflows/ios-build.yml` gera o projeto com XcodeGen e compila o app e a extensão para o iOS Simulator.
- Essa compilação não produz um IPA assinado, não instala o app no iPhone e não valida o comportamento real do Screen Time.
- O projeto usa os Bundle IDs `app.levelup.ios` e `app.levelup.ios.DeviceActivityMonitor`.
- App e extensão declaram o App Group `group.app.levelup.ios` e o entitlement Family Controls.

## Pré-requisitos Apple

1. Uma equipe Apple Developer capaz de criar App IDs, App Group e perfis de provisionamento.
2. Registrar o App Group `group.app.levelup.ios` e associá-lo aos dois App IDs.
3. Solicitar e receber da Apple a autorização Family Controls apropriada para o uso/distribuição pretendido, incluindo app e extensão.
4. Criar perfis de provisionamento compatíveis com os entitlements de cada target.
5. Assinar o app e a extensão com certificados válidos.
6. Instalar em iPhone físico e testar autorização, seleção, bloqueio, aprovação do PIN, expiração, reinício e recuperação após encerramento forçado.

## Limite da conta Apple gratuita

Uma conta Apple gratuita não equivale à adesão paga ao Apple Developer Program e não deve ser tratada como garantia de que será possível criar perfis/certificados de distribuição ou obter o entitlement Family Controls. O fluxo de assinatura em nuvem/TestFlight e a autorização especial da Apple devem ser confirmados antes de qualquer pagamento.

O teste de desenvolvimento com Personal Team normalmente exige Xcode em um Mac e tem limitações próprias; este projeto não pode ser instalado no iPhone apenas porque o GitHub Actions compilou o simulador.

## Situação sem Mac

Com apenas iPhone e GitHub, é possível revisar código, manter documentação e executar a validação de simulador nos runners macOS do GitHub Actions. Não é possível, com a configuração atual, concluir a assinatura local pelo Xcode nem comprovar o bloqueio real no aparelho.

Não adicionar certificados, arquivos .p12, perfis de provisionamento, senhas ou chaves privadas ao repositório. Se futuramente houver pipeline de assinatura, usar GitHub Actions Secrets/Environment e validar o escopo mínimo de cada segredo; nunca enviar esses valores pelo chat.

## Critérios para considerar a instalação pronta

- [ ] App Group registrado e habilitado nos dois targets.
- [ ] Family Controls entitlement aprovado para o app e a extensão.
- [ ] Bundle IDs e perfis de provisionamento compatíveis.
- [ ] IPA assinado gerado por pipeline autorizado.
- [ ] Instalação bem-sucedida no iPhone físico.
- [ ] Bloqueio confirmado nos apps/sites escolhidos.
- [ ] Resgate exige PIN e libera somente pelo prazo configurado.
- [ ] Bloqueio retorna após expiração, inclusive após reinício/encerramento.
- [ ] Backup e importação de progresso testados sem apagar o armazenamento do Safari.

Até todos os critérios serem testados, a integração deve permanecer em rascunho e não substituir a versão web estável.
