# CONVENE on AWS (Hyderabad)

## Current same-site walkthrough (27 October 2026)

The existing HTTPS URL, **https://40.192.35.106/**, now serves the isolated walkthrough database on the same nginx/Next.js port. No second site, port, EC2 instance, EBS volume, or other AWS resource was added. The active database is `/var/lib/convene/walkthrough/convene.db`; its uploads are under `/var/lib/convene/walkthrough/uploads`. It contains 272 profiles, 6 authenticated walkthrough accounts, 114 events, and 192 experiences. The event-specific WebP posters are in the existing production `public/growth-covers` assets. The current Linux runtime is 70,952,503 bytes, and its saved compressed archive is 26,432,165 bytes at `app/test-results/aws-stage-20261027/linux-runtime-walkthrough.tar.gz`. After removing temporary build files, the 10 GiB disk uses about 3.6 GiB.

Sign in at **https://40.192.35.106/login** with `student@walkthrough.invalid`, `organizer@walkthrough.invalid`, or `administrator@walkthrough.invalid`. Their current random passwords are stored only in the ignored local `app/data/local-demo/credentials.json` file. The organizer password was rotated after a pre-hydration form submission exposed its previous value in a URL; old organizer sessions were invalidated. The deployed auth form now waits for hydration and uses POST as its no-JavaScript fallback. Do not copy the credentials file into the repository or onto the server.

The previous live database and uploads remain untouched at `/var/lib/convene/convene.db` and `/var/lib/convene/uploads`. Its root-only configuration is preserved at `/etc/convene.env.before-walkthrough-20261027`. An encrypted off-instance backup of that state is `test-results/aws-backups/convene-backup-20261026T195135Z.tar.gz.dpapi`; a fresh active walkthrough backup is `test-results/aws-backups/convene-backup-20261026T200356Z.tar.gz.dpapi`. `app/scripts/aws/backup.ps1` now backs up whichever of these two database paths is active. Before restoring original data, make another active backup, then from the server run `sudo bash /home/ec2-user/restore-original-data.txt`. That guarded script changes only the app's database configuration, retains both database directories, and rolls back if the original app fails its health check. It has been syntax-checked but intentionally not executed.

The live post-fix smoke check confirmed the form cannot submit before hydration, student sign-in and 10 pages, organizer sign-in and 6 pages, administrator sign-in and 2 pages, an original WebP event poster, and HTTPS certificate validation. The walkthrough database remained active across a service restart. No registration, upload, ticket check-in, or administrator mutation was performed during this check. The base EC2/EBS/public-IPv4 estimate below is unchanged; the 10 GiB EBS volume is billed by provisioned size. The initial-deployment details below are retained as historical records.


Deployed 27 October 2026 from this project copy. Live site: **https://40.192.35.106/**. This is an EC2-assigned public IP. Stopping and starting EC2 can change it; run the IP rebind procedure below after a start. The initial certificate expires 2 November 2026, and a local renewal timer checks twice daily while the instance runs.

```text
Browser -- HTTPS/public IPv4 --> CONVENE security group --> nginx (TLS)
                                                   --> Next.js on 127.0.0.1:3000
                                                   --> encrypted 10 GiB gp3 root EBS
                                                       /var/lib/convene/convene.db
                                                       /var/lib/convene/uploads
Operator IP -- SSH/22 (one /32) ------------------> ec2-user
```

The deployment reuses the account's existing default VPC and public subnet. It created one `t3.micro` EC2 instance (`i-063305cdd994a8899`), one encrypted 10 GiB gp3 volume (`vol-066217573fe876f50`), one security group (`sg-018731cca4eef963b`), one EC2 key pair (`key-0e8767de99bc0872f`), IAM user `convene-cli-20261027`, and IAM role `convene-deploy-20261027`. EC2 automatically created primary network interface `eni-0bdbbb80c561a8168`, which is removed with the instance. The explicitly created resources have the `ConveneDeployment=convene-20261027` tag; the automatic primary network interface is managed by EC2. One access key for the dedicated IAM user was saved only as a Windows-DPAPI-encrypted local credential and its ID is intentionally not published. No EIP, domain, load balancer, NAT gateway, RDS, S3 bucket, snapshot, or paid logging service was created. The role had creation permission during provisioning, then was locked down to read-only EC2 discovery and operations on tagged CONVENE resources. Its dedicated user's sole IAM action is to assume that role. The initial IAM bootstrap and eventual identity teardown use the existing account profile only for IAM operations.

At initial deployment, the application used the **entire existing active SQLite database**, as explicitly requested after the clean-database plan was discussed. This includes existing demo/sample profiles and events as well as other records. No seed or reset ran. The consistent imported database passed `PRAGMA quick_check` and, after an application restart and a temporary signup/login smoke test was removed, contained 8 colleges, 268 users, 2 authenticated users, 108 events, 1,251 registrations, 1,251 tickets, and 160 experience records. Uploads were empty at deployment. The database and uploads live outside the app release directory, and the root EBS volume is set to persist if the instance is terminated.

## What was verified

- Linux `npm ci`, Prisma generation, Next.js production build, and standalone packaging completed on the instance. The Linux runtime is 70,952,321 bytes (67.7 MiB); its compressed off-instance archive is 26,431,282 bytes (25.2 MiB). The copied database was 2,150,400 bytes. Production asset bytes are 5,491,294, including 4,022,460 bytes of event covers.
- The app and nginx are enabled in systemd. The certificate renewal timer is enabled. HTTPS has a trusted Let's Encrypt IP certificate; HTTP redirects to HTTPS. The app listens on loopback. The security group admits SSH only from the operator's IP. IMDSv2 is required, EBS is encrypted, and T3 CPU credits are in Standard mode.
- Live signup, credential login, authenticated dashboard, and targeted smoke-account removal passed. A second temporary signed-in student received HTTP 200 on Dashboard, Events, My Events, Passport, Journey, Grove, recommendations, opportunities, projects, showcase, calendar, leaderboards, and profile; that account was also removed. Organizer and admin entry pages responded over HTTPS to anonymous requests with sign-in content, but privileged workspaces were not tested with privileged credentials. Anonymous registration mutation returned 401; a cross-origin signup request returned 403. The app restarted successfully with all imported record counts and SQLite integrity unchanged.
- The app service used about 82 MiB immediately after restart and about 96 MiB after page requests. The 10 GiB disk used 3.4 GiB after build cleanup, leaving 6.6 GiB. One 1 GiB swap file remains for recovery; a second build-only swap file was removed. The local systemd journal is bounded to 50 MiB and seven days, and nginx uses the OS logrotate configuration.
- Upload limits are configured at 120 KiB per image, 10 MiB per user, 100 MiB total, and 256 MiB of disk headroom. Images are stored beside the persistent database; no upload service or duplicated originals were introduced.
- The existing local isolated suite passed 47/47 tests before this deployment. Organizer/admin actions, ticket QR scanning, event registration, and uploads were not exercised with real privileged production accounts or lasting production records. Their production routes loaded, and the Linux build preserved the implementation, but this is not an end-to-end production claim for those flows. No SMTP provider is configured, so password-reset and verification emails cannot be delivered yet.

## Costs and credits

Read-only AWS pricing checks for `ap-south-2` found EC2 Linux `t3.micro` at **$0.0112/hour**, gp3 storage at **$0.0912/GB-month**, and public IPv4 at **$0.005/hour**. The estimate below uses a 730-hour pricing month, one 10 GiB disk, and one running public IPv4. It excludes taxes and any billed outbound data. The user-provided AWS Credits page showed $100 active credit expiring 26 October 2027; EC2, EBS, and VPC were on the supplied eligible-service list. Promotional credits may cover eligible service charges but [do not cover transaction taxes](https://aws.amazon.com/awscredits/). The account is on a paid plan, so these are real usage charges before credits.

| Running time | EC2 | EBS | IPv4 | Gross base estimate |
| --- | ---: | ---: | ---: | ---: |
| 1 hour | $0.0112 | $0.0012 | $0.0050 | **$0.0174** |
| 24 hours | $0.2688 | $0.0300 | $0.1200 | **$0.4188** |
| 48 hours | $0.5376 | $0.0600 | $0.2400 | **$0.8376** |
| 7 days | $1.8816 | $0.2099 | $0.8400 | **$2.9315** |
| 30 days | $8.0640 | $0.8995 | $3.6000 | **$12.5635** |

EBS uses provisioned size, not the 3.4 GiB currently occupied. EC2 basic metrics, local logging, local/off-instance Windows backup, and Let's Encrypt certificates add no AWS service charge in this design. Extra billed outbound transfer, if any, was priced in the account audit at about $0.1093/GB after applicable allowances. No AWS snapshots or hosted DNS are used. Cost Explorer returned `DataUnavailableException` immediately after deployment and Free Tier usage returned no rows; **the actual bill and remaining credit cannot yet be measured by CLI**. Billing can lag about a day. The $0.84 figure is a resource estimate, not an invoice or a spending cap. Stop or tear down manually after the demonstration; nothing is scheduled to delete the site.

Stopping EC2 ends its compute charge and releases its non-EIP public IPv4, but the 10 GiB EBS volume continues at about $0.00125/hour until it is deleted. A stopped instance will need a new public-IP certificate binding when started. AWS may apply taxes outside promotional credit. Check the AWS Billing Credits and Bills pages for the final amount.

## Operate it from Windows PowerShell

Run these from the repository root, `C:\Users\suhan\OneDrive\Desktop\projects\convene - Copy\EventSphere`. The local SSH private key and the dedicated CLI access key are under ignored `test-results/`; the IAM key is Windows-DPAPI-encrypted for this Windows account. Do not commit or share that folder. The scripts read the exact resource IDs and verify their ownership tag before AWS mutations.

```powershell
& 'app/scripts/aws/manage.ps1' status
& 'app/scripts/aws/manage.ps1' restart  # restart only the app; URL stays the same
& 'app/scripts/aws/manage.ps1' backup   # consistent SQLite + uploads, SSH transfer, DPAPI encryption
& 'app/scripts/aws/manage.ps1' stop     # EBS continues billing
& 'app/scripts/aws/manage.ps1' start    # EC2 may get a new public IP
& 'app/scripts/aws/rebind-ip.ps1'        # after start, refresh SSH source IP, AUTH_URL, TLS certificate
```

To inspect the host directly:

```powershell
ssh -i 'test-results/aws-stage-20261027/convene-ec2-ed25519' ec2-user@40.192.35.106
# On the host:
sudo systemctl status convene nginx convene-cert-renew.timer
sudo journalctl -u convene -n 100 --no-pager
df -h /
free -h
```

The archived Linux runtime is in ignored `app/test-results/aws-stage-20261027/linux-runtime.tar.gz`. To install it as a new release, the script first makes an encrypted backup and retains the previous app release:

```powershell
& 'app/scripts/aws/deploy-release.ps1' -LinuxRuntimeArchive 'app/test-results/aws-stage-20261027/linux-runtime.tar.gz'
& 'app/scripts/aws/rollback.ps1'  # previous app code only; never overwrites SQLite
```

After a code change, rebuild the Linux runtime on the EC2 host from a clean source archive before using `deploy-release.ps1`; do not copy a Windows `node_modules` or Windows standalone output. The original Linux build needed temporary swap and about 5.3 GiB peak used disk. Back up the database before any future migrations. Restoring a database archive is a separate deliberate recovery operation: decrypt it locally with `decrypt-backup.ps1`, inspect `convene.db` and `uploads/`, preserve the current server data, stop the app, and only then replace the persistent data if data recovery is truly intended. DPAPI decryption requires this Windows account.

To permanently remove only the CONVENE-created AWS resources, first create and verify a current encrypted backup, then run:

```powershell
& 'app/scripts/aws/manage.ps1' backup
& 'app/scripts/aws/cleanup.ps1' -BackupPath 'test-results/aws-backups/<verified-backup>.tar.gz.dpapi' -ConfirmPermanentRemoval
```

The cleanup script checks CONVENE tags, terminates the exact instance, waits for its retained EBS volume to detach, deletes that volume, security group, and EC2 key pair, then deletes only the CONVENE IAM user and role. It leaves the existing VPC/subnet, other AWS resources, source code, private key file, and encrypted local backups untouched. **The teardown script has been syntax-checked but intentionally not executed.** Review the backup and script before running it; deletion of the EBS volume is permanent. The account's root audit profile is used only for the final IAM identity deletion.

The HTTPS certificate uses a short-lived IP-address profile, valid for about 160 hours, as described by [Let's Encrypt](https://letsencrypt.org/2026/03/11/shorter-certs-certbot.html). The renewal timer works only while the instance runs and retains that IP. After stop/start, run `rebind-ip.ps1` promptly. No Elastic IP was allocated because it would be an additional persistent billable resource.
