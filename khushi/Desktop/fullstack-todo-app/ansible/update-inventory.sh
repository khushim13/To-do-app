
#!/bin/bash

set -e

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
TERRAFORM_DIR="$PROJECT_DIR/azure-terraform"

FRONTEND_PUBLIC_IP=$(terraform -chdir="$TERRAFORM_DIR" output -raw frontend_public_ip)
FRONTEND_PRIVATE_IP=$(terraform -chdir="$TERRAFORM_DIR" output -raw frontend_private_ip)
BACKEND_PUBLIC_IP=$(terraform -chdir="$TERRAFORM_DIR" output -raw backend_public_ip)
BACKEND_PRIVATE_IP=$(terraform -chdir="$TERRAFORM_DIR" output -raw backend_private_ip)

if [ -z "$FRONTEND_PUBLIC_IP" ] || [ -z "$BACKEND_PUBLIC_IP" ]; then
    echo "Error: Could not retrieve Terraform outputs."
    exit 1
fi

mkdir -p "$PROJECT_DIR/ansible/group_vars/all"

cat > "$PROJECT_DIR/ansible/inventory.ini" <<EOF
[frontend]
frontend-vm ansible_host=$FRONTEND_PUBLIC_IP ansible_user=azureuser ansible_ssh_private_key_file=~/.ssh/id_rsa ansible_ssh_common_args='-o StrictHostKeyChecking=accept-new'

[backend]
backend-vm ansible_host=$BACKEND_PUBLIC_IP ansible_user=azureuser ansible_ssh_private_key_file=~/.ssh/id_rsa ansible_ssh_common_args='-o StrictHostKeyChecking=accept-new'

[azure:children]
frontend
backend

[all:vars]
ansible_python_interpreter=/usr/bin/python3
EOF

cat > "$PROJECT_DIR/ansible/group_vars/all/terraform.yml" <<EOF
frontend_public_ip: "$FRONTEND_PUBLIC_IP"
frontend_private_ip: "$FRONTEND_PRIVATE_IP"
backend_public_ip: "$BACKEND_PUBLIC_IP"
backend_private_ip: "$BACKEND_PRIVATE_IP"
frontend_url: "http://$FRONTEND_PUBLIC_IP"
backend_url: "http://$BACKEND_PRIVATE_IP:5000"
EOF

echo "Inventory and Terraform variables updated."
echo ""
echo "Frontend public IP: $FRONTEND_PUBLIC_IP"
echo "Frontend private IP: $FRONTEND_PRIVATE_IP"
echo "Backend public IP: $BACKEND_PUBLIC_IP"
echo "Backend private IP: $BACKEND_PRIVATE_IP"
echo ""
echo "Frontend URL: http://$FRONTEND_PUBLIC_IP"
echo "Backend URL: http://$BACKEND_PRIVATE_IP:5000"
