# Admin settings

Log in at `/admin` and open **Settings**. Set payment method credentials, enable a method and save its card. The status shows whether it can be used; BasePay additionally requires a live gateway and a minimum ₹100 VIP price. Other supported server settings appear below the payment cards. Panel overrides take precedence over the deployment environment; use the reset control to return to the environment value. Empty secret inputs leave the existing secret unchanged. VIP and ad CMS settings can take precedence over their environment defaults.

Most changes take effect immediately. Port, environment, MongoDB URI and gateway name require a service restart. A Telegram token or bot username change restarts the bot; check its status/logs or test the saved token. Payment credentials should be tested with the payment provider before accepting real payments. Existing in-flight payments may require the previous credentials to verify, so rotate credentials only after pending transactions have settled.

## Deployment and backup

Set a strong `ADMIN_SECRET_KEY` in the hosting environment before using the panel, and preferably set a separate strong, stable `SETTINGS_ENCRYPTION_KEY`. These bootstrap keys cannot be changed from the panel. Secret overrides are encrypted at rest and masked in API responses. Losing/changing the encryption key (or admin key if it is used as the fallback) makes previously saved secrets unreadable; they must be entered again.

Overrides are stored in `server/runtimeSettings.json` by default, not in `.env`. On hosting with ephemeral filesystems, set `RUNTIME_SETTINGS_FILE` to a file on a writable persistent disk, otherwise changes can disappear on redeploy/restart. The production Docker Compose configuration mounts a `settings_data` volume at `/data`; do not remove that volume during upgrades. Back up the settings file securely along with the stable encryption key (stored separately). Only one server instance should write a given settings file; multi-instance deployments need a shared transactional settings store. Existing CMS storage has its own separate persistence requirements.
