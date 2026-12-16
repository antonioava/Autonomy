# Autonomy

App web (instalável no celular) para saber quantos km o veículo ainda roda até o tanque secar.

Feito com React + Vite (PWA) e Firebase (login com Google, Firestore e Hosting).

## Configurar o Firebase (uma vez)

1. Crie um projeto em https://console.firebase.google.com
2. Em **Authentication > Método de login**, ative o provedor **Google**.
3. Em **Firestore Database**, crie o banco (modo produção).
4. Em **Configurações do projeto > Seus apps**, adicione um app **Web** e copie a configuração.
5. Copie `.env.example` para `.env.local` e preencha os valores.

## Rodar localmente

```bash
npm install
npm run dev
```

## Publicar

```bash
npm install -g firebase-tools
firebase login
firebase use --add            # escolha o projeto criado acima
npm run build
firebase deploy               # publica o site e as regras do Firestore
```

Depois de publicado, no celular abra o site e use **Adicionar à tela inicial** para instalar como app.

## Dados

Tudo fica em `usuarios/{uid}/...` no Firestore, e as regras em `firestore.rules` só deixam cada pessoa ver os próprios dados.
