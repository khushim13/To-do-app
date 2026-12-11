
#!/bin/bash

set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TERRAFORM_DIR="$PROJECT_DIR/azure-terraform"

echo "=================================="
echo " Starting Azure Deployment"
echo "=================================="

echo ""
echo "[1/4] Initializing Terraform..."
terraform -chdir="$TERRAFORM_DIR" init -input=false

echo ""
echo "[2/4] Creating/updating Azure infrastructure..."
terraform -chdir="$TERRAFORM_DIR" apply

echo ""
echo "[3/4] Updating Ansible inventory..."
"$PROJECT_DIR/ansible/update-inventory.sh"

echo ""
echo "[4/4] Deploying application using Ansible..."
ansible-playbook \
    -i "$PROJECT_DIR/ansible/inventory.ini" \
    "$PROJECT_DIR/ansible/playbook.yml" \
    --ask-vault-pass

echo ""
echo "=================================="
echo " Deployment completed successfully!"
echo "=================================="

echo ""
echo "Frontend URL:"
terraform -chdir="$TERRAFORM_DIR" output -raw frontend_url

echo ""
echo "Backend URL:"
terraform -chdir="$TERRAFORM_DIR" output -raw backend_url

