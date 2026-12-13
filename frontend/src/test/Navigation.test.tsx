import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DashboardLayout } from '../layouts/DashboardLayout';

// Mock api to prevent actual network requests
vi.mock('@/lib/api', () => ({
  settingsApi: {
    system: vi.fn().mockResolvedValue({ version: '0.1.0', data_dir: '/tmp/markio' })
  }
}));

describe('DashboardLayout', () => {
  it('只保留桌面版的导航项，不再有订阅与积分', async () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <DashboardLayout><div>content</div></DashboardLayout>
      </MemoryRouter>
    );
    expect(screen.getByText('工作台')).toBeInTheDocument();
    expect(screen.getByText('历史任务')).toBeInTheDocument();
    expect(screen.getByText('模型设置')).toBeInTheDocument();
    expect(screen.queryByText('订阅与积分')).not.toBeInTheDocument();
    expect(screen.queryByText('立即充值')).not.toBeInTheDocument();
    expect(await screen.findByText(/v0\.1\.0/)).toBeInTheDocument();
  });
});
