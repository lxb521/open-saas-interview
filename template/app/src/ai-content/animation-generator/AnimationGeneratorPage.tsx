import { useState } from 'react';
import { useQuery, useAction } from 'wasp/client/operations';
import { generateHtmlAnimation, getHtmlAnimations, deleteHtmlAnimation } from 'wasp/client/operations';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../client/components/ui/card';
import { Button } from '../client/components/ui/button';
import { Textarea } from '../client/components/ui/textarea';
import { Input } from '../client/components/ui/input';
import { Badge } from '../client/components/ui/badge';
import { Loader2, Play, Trash2, Code, AlertCircle } from 'lucide-react';
import { toast } from '../client/components/ui/use-toast';

// ============================================================================
// Animation Generator Page
// Main UI component for the HTML Animation Generator feature
// ============================================================================

export function AnimationGeneratorPage() {
  // State for the input prompt and title
  const [prompt, setPrompt] = useState('');
  const [title, setTitle] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  // Queries and actions
  const { data: animations, isLoading: isLoadingHistory, refetch } = useQuery(getHtmlAnimations);
  const generateAction = useAction(generateHtmlAnimation);
  const deleteAction = useAction(deleteHtmlAnimation);

  // Handle generation
  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast({
        title: 'Please enter a description',
        description: 'Describe the animation you want to generate',
        variant: 'destructive',
      });
      return;
    }

    if (!title.trim()) {
      toast({
        title: 'Please enter a title',
        description: 'Give your animation a name',
        variant: 'destructive',
      });
      return;
    }

    setIsGenerating(true);
    try {
      await generateAction({ prompt, title });

      toast({
        title: 'Animation generated!',
        description: 'Your HTML animation has been created and saved',
      });

      // Clear inputs and refresh history
      setPrompt('');
      setTitle('');
      refetch();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to generate animation';

      if (errorMessage.includes('402')) {
        toast({
          title: 'Insufficient credits',
          description: 'You need 3 credits to generate an animation. Please upgrade your plan.',
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Generation failed',
          description: errorMessage,
          variant: 'destructive',
        });
      }
    } finally {
      setIsGenerating(false);
    }
  };

  // Handle deletion
  const handleDelete = async (id: string) => {
    try {
      await deleteAction({ id });
      toast({
        title: 'Deleted',
        description: 'Animation record deleted',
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
        <h1 className="text-4xl font-bold mb-2">Animation Generator</h1>
        <p className="text-muted-foreground text-lg">
          Create beautiful HTML animations from text descriptions using AI
        </p>
      </div>

      {/* Input Section */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Play className="h-5 w-5" />
            Generate an Animation
          </CardTitle>
          <CardDescription>
            Describe the animation you want and give it a title
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-1 block">Title</label>
              <Input
                placeholder="e.g., Bouncing Ball, Particle Effect, Loading Spinner"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                disabled={isGenerating}
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Description</label>
              <Textarea
                placeholder="Describe your animation... (e.g., 'A colorful bouncing ball with a shadow that scales as it bounces, on a gradient background')"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                className="min-h-[150px]"
                disabled={isGenerating}
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="text-sm text-muted-foreground">
                {prompt.length} characters
                {prompt.length > 10000 && (
                  <span className="text-destructive ml-2">
                    (Max: 10,000 characters)
                  </span>
                )}
              </div>
              <Button
                onClick={handleGenerate}
                disabled={isGenerating || !prompt.trim() || !title.trim() || prompt.length > 10000}
                className="gap-2"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Generate Animation (3 credits)
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Animation History */}
      <Card>
        <CardHeader>
          <CardTitle>Your Animations</CardTitle>
          <CardDescription>
            View and manage your generated HTML animations
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingHistory ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : !animations || animations.length === 0 ? (
            <div className="text-center py-12">
              <AlertCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">No animations yet</p>
              <p className="text-sm text-muted-foreground mt-2">
                Your generated animations will appear here
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {animations.map((anim) => (
                <AnimationCard
                  key={anim.id}
                  animation={anim}
                  onDelete={() => handleDelete(anim.id)}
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
// Animation Card Component
// Displays a single animation record with preview capability
// ============================================================================

interface AnimationCardProps {
  animation: {
    id: string;
    title: string;
    prompt: string;
    htmlCode: string;
    status: string;
    createdAt: Date;
  };
  onDelete: () => void;
}

function AnimationCard({ animation, onDelete }: AnimationCardProps) {
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  return (
    <Card className="relative">
      <CardContent className="pt-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <Badge variant="outline" className="gap-1">
                <Code className="h-3 w-3" />
                {animation.status}
              </Badge>
            </div>
            <h3 className="text-lg font-semibold">{animation.title}</h3>
            <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
              {animation.prompt}
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              {new Date(animation.createdAt).toLocaleString()}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsPreviewOpen(!isPreviewOpen)}
            >
              {isPreviewOpen ? 'Close Preview' : 'Preview'}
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

        {/* HTML Preview (sandboxed) */}
        {isPreviewOpen && (
          <div className="border rounded-md overflow-hidden">
            <iframe
              srcDoc={animation.htmlCode}
              sandbox="allow-scripts"
              className="w-full h-[400px] bg-white"
              title={`Preview: ${animation.title}`}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
