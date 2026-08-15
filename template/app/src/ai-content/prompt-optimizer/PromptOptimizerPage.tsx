import { useState } from 'react';
import { useQuery, useAction } from 'wasp/client/operations';
import { optimizePrompt, getPromptOptimizations, deletePromptOptimization } from 'wasp/client/operations';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../client/components/ui/card';
import { Button } from '../client/components/ui/button';
import { Textarea } from '../client/components/ui/textarea';
import { Badge } from '../client/components/ui/badge';
import { Loader2, Sparkles, Trash2, TrendingUp, AlertCircle } from 'lucide-react';
import { toast } from '../client/components/ui/use-toast';

// ============================================================================
// Prompt Optimizer Page
// Main UI component for the Prompt Optimizer feature
// ============================================================================

export function PromptOptimizerPage() {
  // State for the input prompt
  const [inputPrompt, setInputPrompt] = useState('');
  const [isOptimizing, setIsOptimizing] = useState(false);

  // Queries and actions
  const { data: optimizations, isLoading: isLoadingHistory, refetch } = useQuery(getPromptOptimizations);
  const optimizePromptAction = useAction(optimizePrompt);
  const deleteOptimizationAction = useAction(deletePromptOptimization);

  // Handle optimization
  const handleOptimize = async () => {
    if (!inputPrompt.trim()) {
      toast({
        title: 'Please enter a prompt',
        description: 'Enter a prompt to optimize',
        variant: 'destructive',
      });
      return;
    }

    setIsOptimizing(true);
    try {
      await optimizePromptAction({ prompt: inputPrompt });

      toast({
        title: 'Prompt optimized successfully!',
        description: 'Your prompt has been improved and saved to history',
      });

      // Clear input and refresh history
      setInputPrompt('');
      refetch();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to optimize prompt';

      // Handle specific error cases
      if (errorMessage.includes('402')) {
        toast({
          title: 'Insufficient credits',
          description: 'You need 1 credit to optimize a prompt. Please upgrade your plan.',
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Optimization failed',
          description: errorMessage,
          variant: 'destructive',
        });
      }
    } finally {
      setIsOptimizing(false);
    }
  };

  // Handle deletion
  const handleDelete = async (id: string) => {
    try {
      await deleteOptimizationAction({ id });
      toast({
        title: 'Deleted',
        description: 'Optimization record deleted',
      });
      refetch();
    } catch (error) {
      toast({
        title: 'Delete failed',
        description: error instanceof Error ? error.message : 'Failed to delete',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-4xl font-bold mb-2">Prompt Optimizer</h1>
        <p className="text-muted-foreground text-lg">
          Improve your prompts with AI-powered optimization and multi-dimensional scoring
        </p>
      </div>

      {/* Input Section */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5" />
            Optimize Your Prompt
          </CardTitle>
          <CardDescription>
            Enter a prompt and let AI improve it with specific suggestions and better structure
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            placeholder="Enter your prompt here... (e.g., 'Create a button with animation')"
            value={inputPrompt}
            onChange={(e) => setInputPrompt(e.target.value)}
            className="min-h-[150px] mb-4"
            disabled={isOptimizing}
          />
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">
              {inputPrompt.length} characters
              {inputPrompt.length > 10000 && (
                <span className="text-destructive ml-2">
                  (Max: 10,000 characters)
                </span>
              )}
            </div>
            <Button
              onClick={handleOptimize}
              disabled={isOptimizing || !inputPrompt.trim() || inputPrompt.length > 10000}
              className="gap-2"
            >
              {isOptimizing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Optimizing...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Optimize Prompt (1 credit)
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Optimization History */}
      <Card>
        <CardHeader>
          <CardTitle>Optimization History</CardTitle>
          <CardDescription>
            View your past prompt optimizations and their improvements
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingHistory ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : !optimizations || optimizations.length === 0 ? (
            <div className="text-center py-12">
              <AlertCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">No optimizations yet</p>
              <p className="text-sm text-muted-foreground mt-2">
                Your optimized prompts will appear here
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {optimizations.map((opt) => (
                <OptimizationCard
                  key={opt.id}
                  optimization={opt}
                  onDelete={() => handleDelete(opt.id)}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================================================
// Optimization Card Component
// Displays a single optimization record with before/after comparison
// ============================================================================

interface OptimizationCardProps {
  optimization: {
    id: string;
    originalPrompt: string;
    optimizedPrompt: string;
    scoreBefore: number;
    scoreAfter: number;
    suggestions: unknown;
    iterations: number;
    createdAt: Date;
  };
  onDelete: () => void;
}

function OptimizationCard({ optimization, onDelete }: OptimizationCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const scoreImprovement = optimization.scoreAfter - optimization.scoreBefore;

  return (
    <Card className="relative">
      <CardContent className="pt-6">
        {/* Header with score comparison */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <Badge variant="outline" className="gap-1">
                <TrendingUp className="h-3 w-3" />
                Score: {optimization.scoreBefore} → {optimization.scoreAfter}
              </Badge>
              {scoreImprovement > 0 && (
                <Badge variant="default" className="bg-green-600">
                  +{scoreImprovement}
                </Badge>
              )}
              <Badge variant="secondary">
                {optimization.iterations} iteration{optimization.iterations !== 1 ? 's' : ''}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {new Date(optimization.createdAt).toLocaleString()}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsExpanded(!isExpanded)}
            >
              {isExpanded ? 'Collapse' : 'Expand'}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onDelete}
              className="text-destructive hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Original prompt (always visible) */}
        <div className="mb-4">
          <h4 className="text-sm font-semibold mb-2 text-muted-foreground">Original Prompt</h4>
          <div className="bg-muted p-3 rounded-md">
            <p className="text-sm whitespace-pre-wrap">{optimization.originalPrompt}</p>
          </div>
        </div>

        {/* Optimized prompt (expandable) */}
        {isExpanded && (
          <>
            <div className="mb-4">
              <h4 className="text-sm font-semibold mb-2 text-muted-foreground">Optimized Prompt</h4>
              <div className="bg-primary/5 border border-primary/20 p-3 rounded-md">
                <p className="text-sm whitespace-pre-wrap">{optimization.optimizedPrompt}</p>
              </div>
            </div>

            {/* Suggestions */}
            {Array.isArray(optimization.suggestions) && optimization.suggestions.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold mb-2 text-muted-foreground">Suggestions Applied</h4>
                <ul className="space-y-2">
                  {(optimization.suggestions as string[]).map((suggestion, index) => (
                    <li key={index} className="flex items-start gap-2 text-sm">
                      <span className="text-primary font-semibold">{index + 1}.</span>
                      <span>{suggestion}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
