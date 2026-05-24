# The Discord bot that **Bait** compromised accounts

[![License](https://img.shields.io/github/license/glazk0/bait)](LICENSE)
[![Contributors](https://img.shields.io/github/contributors/glazk0/bait.svg)](https://gitHub.com/glazk0/bait/graphs/contributors/)

A simple & user-friendly Discord bot that lets you designate one channel as a trap and take action on any spammers or self-bots that post in it.

## Features

- **One-channel honeypot**: pick a channel, anything posted there triggers your configured action.
- **Three actions**: `none` (log only), `softban` (ban + immediate unban), or `ban` (permanent, with 7-day message purge).
- **Optional log channel**: every trip is posted as a localized embed.
- **In-server setup**: configure everything through `/setup`, no editing config files required.
- **Multilingual**: bot responses are localized per server.

## Table of Contents

- [Usage](#usage)
- [Installation](#installation)
- [Contributing](#contributing)
- [Localization](#localization)
- [Issues](#issues)
- [License](#license)

## Usage

1. Invite the bot to your Discord server and ensure it has the **Ban Members** permission.
2. Run `/setup` and pick your honeypot channel, the action to take, and (optionally) a log channel.
3. Make sure the `.env` file is configured correctly. (_Only if you are self-hosting_)
4. Start the bot using the installation instructions. (_Only if you are self-hosting_)

## Installation

> [!NOTE]
> We recommend using our hosted version of Bait.

To get started, follow these steps:

1. Clone the repository:

```bash
git clone https://github.com/glazk0/bait.git
```

2. Install dependencies:

```bash
pnpm install
```

3. Copy the example config file and fill in the values:

```bash
cp .env.example .env
```

4. Start Postgres and Redis (you can use the included compose file):

```bash
docker compose -f .docker/docker-compose.dev.yml up -d
```

5. Apply the database migrations:

```bash
pnpm db:migrate
```

6. Build and start the bot:

```bash
pnpm build
pnpm start
```

## Contributing

We welcome contributions from the community. If you have ideas for improvements or find issues, please open a pull request or submit an issue.

<a href="https://github.com/glazk0/bait/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=glazk0/bait" />
</a>

## Localization

Bait is currently available in the following languages:

- English
- Français

To add a new language, drop a `src/locales/<locale>/` folder with the same namespace JSON files as `en-US/`. Locales are auto-discovered at boot.

## Issues

If you find a bug or have a feature request, please [open an issue](https://github.com/glazk0/bait/issues/new/choose) on GitHub.

## License

Distributed under the MIT License. See [LICENSE](LICENSE) for more information.
