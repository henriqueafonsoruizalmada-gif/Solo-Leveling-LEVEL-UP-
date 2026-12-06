# LEVEL UP — base nativa iOS

Esta pasta inicia a integração nativa do LEVEL UP sem substituir o PWA existente.

## Estado atual

- O aplicativo principal continua sendo o PWA publicado pelo GitHub Pages.
- Os arquivos Swift abaixo são uma fundação técnica; ainda não existe um projeto Xcode configurado nem um binário instalável.
- O bloqueio de aplicativos ainda não está ativo.
- A autorização Family Controls para distribuição precisa ser solicitada e aprovada pela Apple.
- A compilação e os testes em dispositivo exigem um ambiente macOS com Xcode.

## Estrutura

- `Sources/ScreenTime/ScreenTimeAccessManager.swift`: autorização individual e aplicação/remoção de bloqueios via ManagedSettings.
- `Sources/ScreenTime/AppSelectionView.swift`: interface nativa para solicitar autorização e escolher aplicativos.

## Próximas etapas

1. Criar o projeto iOS no Xcode e definir o deployment target compatível (iOS 16 ou superior).
2. Ativar a capability Family Controls e configurar os entitlements de desenvolvimento.
3. Validar autorização individual e seleção de apps em um iPhone de teste.
4. Implementar persistência segura da seleção e o monitoramento de períodos com DeviceActivity, incluindo a extensão necessária.
5. Definir a ponte entre a interface web existente e o módulo nativo, com validação nativa de resgates e duração das recompensas.
6. Solicitar à Apple o entitlement de distribuição Family Controls antes de distribuir o app.

## Segurança e preservação de dados

Não limpar o Safari, o armazenamento do site ou o localStorage. O progresso atual do PWA deve permanecer intacto. A integração nativa deverá ser adicionada em paralelo e só assumir o controle de bloqueios depois de autorização explícita do usuário.

Nenhum segredo, certificado, chave privada ou perfil de provisionamento deve ser armazenado no repositório.
