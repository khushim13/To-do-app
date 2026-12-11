
output "frontend_public_ip" {
  value = azurerm_public_ip.frontend_public_ip.ip_address
}

output "frontend_private_ip" {
  value = azurerm_network_interface.frontend_nic.private_ip_address
}

output "backend_public_ip" {
  value = azurerm_public_ip.backend_public_ip.ip_address
}

output "backend_private_ip" {
  value = azurerm_network_interface.backend_nic.private_ip_address
}

output "frontend_url" {
  value = "http://${azurerm_public_ip.frontend_public_ip.ip_address}"
}

output "backend_url" {
  value = "http://${azurerm_network_interface.backend_nic.private_ip_address}:5000"
}

output "frontend_ssh_command" {
  value = "ssh ${var.admin_username}@${azurerm_public_ip.frontend_public_ip.ip_address}"
}

output "backend_ssh_command" {
  value = "ssh ${var.admin_username}@${azurerm_public_ip.backend_public_ip.ip_address}"
}
