# Full-Stack To-Do App --- Azure Deployment Guide

Deploy the To-Do application to Microsoft Azure using **Terraform**,
**Ansible**, and **Docker Compose**.

The deployment workflow is designed so that, after completing the
one-time setup, you can deploy or update the application with:

``` bash
./deploy.sh
```

> **Important:** Every person deploying this project must use their own
> Azure subscription, credentials, SSH key, database password, and
> Ansible Vault password. Never share or commit private keys, plaintext
> secrets, Terraform state, or personal configuration files.

------------------------------------------------------------------------

## 1. Architecture

Terraform provisions the Azure virtual machine and networking. Ansible
connects to the VM over SSH, installs the required packages, clones the
application repository, writes the protected environment file, and
starts the Docker Compose services.

The application runs as three containers:

-   **Frontend:** exposed on port `3000`
-   **Backend:** exposed on port `5000`
-   **MySQL:** available only inside the Docker network; port `3306` is
    not published publicly

The browser accesses the frontend and sends API requests to the backend
using the VM's public IP address.

------------------------------------------------------------------------

## 2. Prerequisites

Install the following tools on your local machine:

-   [Git](https://git-scm.com/)
-   [Terraform](https://developer.hashicorp.com/terraform/install)
-   [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli)
-   [Ansible](https://docs.ansible.com/ansible/latest/installation_guide/intro_installation.html)
-   An SSH client

Docker is used on the Azure VM to run the application. You do not need a
local Docker daemon just to run the deployment workflow.

You also need:

1.  An active Azure subscription.
2.  Permission to create the Azure resources defined in the Terraform
    configuration.
3.  A GitHub account or access to clone this repository.

Check that the tools are installed:

``` bash
git --version
terraform version
az version
ansible --version
```

------------------------------------------------------------------------

## 3. Clone the repository

``` bash
git clone https://github.com/khushim13/to-do-app-aws.git
cd to-do-app-aws
```

Run the remaining commands from the repository root unless a section
says otherwise.

------------------------------------------------------------------------

## 4. Authenticate with Azure

Sign in using the Azure CLI:

``` bash
az login
```

If you have more than one Azure subscription, list them:

``` bash
az account list --output table
```

Select the subscription you want to use:

``` bash
az account set --subscription "<SUBSCRIPTION_ID>"
```

Verify the active subscription:

``` bash
az account show --output table
```

The Azure identity you use must have permission to create and manage the
resources in the Terraform configuration.

------------------------------------------------------------------------

## 5. Configure Terraform

Go to the Terraform directory:

``` bash
cd azure-terraform
```

Create your local variables file from the example:

``` bash
cp terraform.tfvars.example terraform.tfvars
```

Edit `terraform.tfvars` and provide values for the variables declared in
`variables.tf`:

``` bash
nano terraform.tfvars
```

The example file should contain placeholders only. The exact variable
names and values must match the Terraform configuration in this
repository. Do not copy another person's subscription details,
credentials, or SSH key.

### Generate an SSH key if needed

If you do not already have an SSH key pair, create one:

``` bash
ssh-keygen -t rsa -b 4096
```

The public key is normally located at:

``` bash
cat ~/.ssh/id_rsa.pub
```

Configure Terraform to use the **public** key. Keep the private key
(`~/.ssh/id_rsa`) on your own machine and never commit or share it.

Return to the repository root:

``` bash
cd ..
```

------------------------------------------------------------------------

## 6. Configure Ansible Vault

Create the group variables directory:

``` bash
mkdir -p ansible/group_vars/azure
```

Create an encrypted Vault file:

``` bash
EDITOR=nano ansible-vault create ansible/group_vars/azure/vault.yml
```

Add the database password variable:

``` yaml
mysql_root_password: "REPLACE_WITH_YOUR_OWN_STRONG_PASSWORD"
```

Save and close the editor. Ansible Vault encrypts the file when you save
it.

Choose a strong Vault password and store it safely. You will need this
password when running the deployment script. **Do not put the Vault
password in the repository or in the deployment script.**

The encrypted `vault.yml` may be committed if you want to distribute the
encrypted configuration, but every user should create their own file and
use their own Vault password. Do not reuse another person's database
password.

------------------------------------------------------------------------

## 7. Check generated and private files

The deployment helper generates the Ansible inventory and
Terraform-derived URLs. These files are specific to the machine and
infrastructure being deployed.

The following files should remain local and should be ignored by Git:

``` gitignore
.env
.env.*
!.env.example

**/.terraform/
**/terraform.tfstate
**/terraform.tfstate.*
**/terraform.tfvars
**/*.tfplan

ansible/inventory.ini
ansible/group_vars/azure/terraform.yml

node_modules/
.DS_Store
```

Keep the encrypted Ansible Vault file only if you intentionally choose
to version-control it. Never commit plaintext secrets.

Check what Git is about to include:

``` bash
git status
```

If a secret file was committed in the past, deleting it in a later
commit does not remove it from Git history. Rotate any credentials that
may have been exposed.

------------------------------------------------------------------------

## 8. Deploy with one command

From the repository root, make the scripts executable:

``` bash
chmod +x deploy.sh
chmod +x ansible/update-inventory.sh
```

Run the deployment:

``` bash
./deploy.sh
```

The script performs the following operations:

1.  Initializes Terraform.
2.  Applies the Terraform configuration to create or update Azure
    infrastructure.
3.  Reads the Terraform outputs and regenerates the Ansible inventory
    and deployment URLs.
4.  Runs the Ansible playbook to configure the VM and deploy the
    application.
5.  Prints the frontend and backend URLs.

You may be prompted to:

-   Approve Terraform's proposed infrastructure changes.
-   Enter your Ansible Vault password.

These prompts are intentional. Review Terraform's proposed changes
before approving them.

### Expected application URLs

The script prints the actual URLs after deployment. They will follow
this pattern:

``` text
Frontend: http://<AZURE_VM_PUBLIC_IP>:3000
Backend:  http://<AZURE_VM_PUBLIC_IP>:5000
```

Open the frontend URL in your browser and test the application.

------------------------------------------------------------------------

## 9. Verify the deployment

You can check the container status from your local machine:

``` bash
ansible -i ansible/inventory.ini azure -b \
  -m shell \
  -a 'cd /opt/fullstack-todo-app && docker compose ps' \
  --ask-vault-pass
```

You should see the `frontend`, `backend`, and `mysql` services running.

To inspect recent logs:

``` bash
ansible -i ansible/inventory.ini azure -b \
  -m shell \
  -a 'cd /opt/fullstack-todo-app && docker compose logs --tail=80 mysql backend frontend' \
  --ask-vault-pass
```

Do not share logs or command output that contains secrets.

------------------------------------------------------------------------

## 10. Deploying updates

After pushing application changes to the branch configured in
`ansible/playbook.yml`, run:

``` bash
./deploy.sh
```

Terraform should leave unchanged infrastructure in place. Ansible will
update the cloned repository and rebuild/restart the Compose services as
specified in the playbook.

Review Terraform's plan each time. Do not assume every run is
non-destructive.

------------------------------------------------------------------------

## 11. Clean up Azure resources

Azure virtual machines and other resources can continue to incur charges
while they exist.

To remove the resources managed by this Terraform configuration, run:

``` bash
terraform -chdir=azure-terraform destroy
```

Review the proposed destruction carefully before confirming.

> **Warning:** Destroying infrastructure can permanently remove the VM
> and any data stored only on it. Back up anything you need first. A
> database volume on that VM is not a substitute for a backup.

------------------------------------------------------------------------

## 12. Security and cost notes

-   Never commit `.env`, `terraform.tfvars`, Terraform state, private
    SSH keys, or plaintext passwords.
-   Use your own Azure subscription, SSH key, database password, and
    Vault password.
-   Do not expose the MySQL port `3306` publicly.
-   Restrict SSH access to trusted source IP addresses where possible.
-   For production, use HTTPS through a reverse proxy or managed ingress
    and avoid exposing development servers directly.
-   Review Azure pricing for the VM size, disks, public IP, networking,
    and other resources in your region.
-   Stop or deallocate the VM when you do not need it, if your
    deployment design allows it. Deallocation can reduce compute
    charges, but some attached resources may continue to incur costs.

------------------------------------------------------------------------

## Troubleshooting

### Azure authentication fails

Run:

``` bash
az login
az account show
```

Make sure the correct subscription is selected and your account has
sufficient permissions.

### Terraform cannot find a variable

Check `variables.tf` and ensure that `terraform.tfvars` defines the
required variables using the exact names expected by the configuration.

### Ansible cannot decrypt the Vault file

Run the deployment command again and provide the correct Vault password
when prompted. For manual Ansible commands, include:

``` bash
--ask-vault-pass
```

### Ansible cannot connect to the VM

Check that:

-   The VM has a public IP.
-   The SSH private key corresponding to the configured public key is
    available locally.
-   The inventory was regenerated by `ansible/update-inventory.sh`.
-   The Azure network security rules allow SSH from your current IP
    address.

### Containers are not running

Check the status and logs using the verification commands above. Confirm
that the remote `.env` file was generated by Ansible and that the
database password in Ansible Vault is correct.

------------------------------------------------------------------------

## Deployment workflow summary

``` text
Clone repository
      |
      v
Install prerequisites
      |
      v
Authenticate with Azure
      |
      v
Configure terraform.tfvars
      |
      v
Create Ansible Vault file
      |
      v
Run ./deploy.sh
      |
      v
Terraform provisions Azure VM
      |
      v
Ansible configures VM and deploys app
      |
      v
Open frontend URL and test
```

**The goal:** after the initial machine-specific setup, deploy the
application with a single command:

``` bash
./deploy.sh
```
