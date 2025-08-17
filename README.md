docker run -it --rm \
  --name n8n \
  -p 5678:5678 \
  -e N8N_LICENSE_KEY="52d4c04f-57fc-4d62-af95-ad882c2cc04e" \
  -v n8n_data:/home/node/.n8n \
  n8nio/n8n
