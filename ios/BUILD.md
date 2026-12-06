# Build e distribuição iOS

## O que o CI valida
O GitHub Actions gera o projeto Xcode com XcodeGen e compila o app SwiftUI e a extensão DeviceActivityMonitor para o simulador iOS. Isso verifica a compilação, não gera um IPA assinado nem prova o funcionamento em aparelho físico.

## Requisitos para instalação real
- Registrar o App Group group.app.levelup.ios e associá-lo ao app e à extensão nos identificadores/perfis de provisionamento.
- Um Mac com Xcode compatível para instalação local, ou um pipeline de assinatura/distribuição configurado.
- Identificador de App Group e Bundle IDs registrados de forma consistente.
- Aprovação da Apple para o entitlement Family Controls de distribuição.
- Assinatura/provisioning adequados para app e extensão.
- Teste de autorização, seleção, bloqueio e expiração em iPhone físico.

Não coloque certificados, senhas, chaves privadas ou tokens no repositório ou no chat.

## Preservação de dados
O PWA no Safari e o WKWebView do aplicativo nativo possuem armazenamentos localStorage separados. Para levar o progresso existente ao app nativo, exporte o backup JSON no Safari e importe-o dentro da aba Sistema do app. A importação substitui os dados do armazenamento do WKWebView, não os dados do Safari. Guarde o arquivo de backup antes de importar.

## Limites honestos
A janela monitorada é limitada por decisão do LEVEL UP a 15–1439 minutos; 23h59 é um teto interno do app, não um máximo oficial confirmado pela documentação consultada da Apple. A Apple documenta um mínimo de 15 minutos e um erro para intervalos longos demais, sem publicar nessa referência um teto numérico. A documentação também condiciona callbacks do monitor ao uso do dispositivo durante o intervalo; a precisão da restauração após expiração deve ser validada em iPhone físico. O app reconcilia a expiração quando é aberto/retomado, mas isso não substitui o teste da extensão.
O PIN de quatro dígitos é uma barreira de compromisso, não proteção inviolável. A pessoa de confiança deve revisar a conclusão real das missões antes de aprovar cada resgate. Um usuário com controle técnico completo do aparelho pode remover ou reconfigurar o aplicativo/dispositivo.