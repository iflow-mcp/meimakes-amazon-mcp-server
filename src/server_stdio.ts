#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  InitializeRequestSchema,
  PingRequestSchema,
  ListResourcesRequestSchema,
  ListPromptsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import dotenv from 'dotenv';
import { searchProducts, addToCart, getCart, checkLoginStatus } from './amazon';
import { getPage } from './browser';
import { saveAmazonSession } from './session-manager';

dotenv.config();

// Create MCP Server
const mcpServer = new Server({
  name: 'amazon-cart-server',
  version: '1.0.0',
}, {
  capabilities: {
    tools: {},
    resources: {},
    prompts: {},
  },
});

// Handle initialization
mcpServer.setRequestHandler(InitializeRequestSchema, async () => {
  console.log('Initialize request received');
  return {
    protocolVersion: '2024-11-05',
    capabilities: {
      tools: {},
      resources: {},
      prompts: {},
    },
    serverInfo: {
      name: 'amazon-cart-server',
      version: '1.0.0',
    },
  };
});

// Handle ping (keepalive)
mcpServer.setRequestHandler(PingRequestSchema, async () => {
  console.log('Ping request received');
  return {};
});

// Handle resources list (we don't have any, but need to respond)
mcpServer.setRequestHandler(ListResourcesRequestSchema, async () => {
  console.log('List resources request received');
  return {
    resources: [],
  };
});

// Handle prompts list (we don't have any, but need to respond)
mcpServer.setRequestHandler(ListPromptsRequestSchema, async () => {
  console.log('List prompts request received');
  return {
    prompts: [],
  };
});

// Define MCP Tools
mcpServer.setRequestHandler(ListToolsRequestSchema, async () => {
  console.log('List tools request received');
  return {
    tools: [
    {
      name: 'search_amazon',
      description: 'Search for products on Amazon',
      inputSchema: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Search query for Amazon products',
          },
        },
        required: ['query'],
      },
    },
    {
      name: 'add_to_cart',
      description: 'Add a product to Amazon cart',
      inputSchema: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Product name to search and add',
          },
          asin: {
            type: 'string',
            description: 'Amazon ASIN (product ID) - use this if known',
          },
          quantity: {
            type: 'number',
            description: 'Quantity to add (default: 1)',
            default: 1,
          },
        },
      },
    },
    {
      name: 'view_cart',
      description: 'View current Amazon cart contents',
      inputSchema: {
        type: 'object',
        properties: {},
      },
    },
    {
      name: 'check_login',
      description: 'Check if logged into Amazon',
      inputSchema: {
        type: 'object',
        properties: {},
      },
    },
    {
      name: 'save_session',
      description: '(Optional) Manually trigger session save. Sessions are automatically saved periodically, after operations, and on shutdown, so this is typically not needed.',
      inputSchema: {
        type: 'object',
        properties: {},
      },
    },
    ],
  };
});

mcpServer.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    let result;

    switch (name) {
      case 'search_amazon':
        result = await searchProducts((args as any)?.query);
        break;
      case 'add_to_cart':
        result = await addToCart(args as any);
        break;
      case 'view_cart':
        result = await getCart();
        break;
      case 'check_login':
        result = await checkLoginStatus();
        break;
      case 'save_session':
        const page = await getPage();
        await saveAmazonSession(page);
        result = {
          success: true,
          message: 'Amazon session saved successfully. Your login will persist across server restarts.',
        };
        break;
      default:
        throw new Error(`Unknown tool: ${name}`);
    }

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: false,
            error: error instanceof Error ? error.message : String(error),
          }, null, 2),
        },
      ],
      isError: true,
    };
  }
});

// Start stdio server
async function main() {
  console.error('Starting Amazon MCP Server (stdio mode)...');
  
  const transport = new StdioServerTransport();
  await mcpServer.connect(transport);
  
  console.error('Amazon MCP Server (stdio) started and listening');
}

main().catch((error) => {
  console.error('Fatal error in main():', error);
  process.exit(1);
});